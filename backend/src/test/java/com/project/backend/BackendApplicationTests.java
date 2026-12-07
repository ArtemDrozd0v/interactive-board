package com.project.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.project.backend.account.AccountRepository;
import com.project.backend.board.BoardRepository;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
    "spring.config.import=",
    "spring.datasource.url=jdbc:h2:mem:salzu-tests;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.datasource.driver-class-name=org.h2.Driver"
})
@AutoConfigureMockMvc
class BackendApplicationTests {
    private static final String PASSWORD = "test-password-123";
    private static final String BOARD = "{\"version\":2,\"title\":\"Личная доска\",\"camera\":{\"x\":0,\"y\":0,\"scale\":1},\"items\":[]}";
    @Autowired MockMvc mvc;
    @Autowired AccountRepository accounts;
    @Autowired BoardRepository boards;
    @Autowired PasswordEncoder passwords;
    @Autowired ObjectMapper json;

    private String email() { return UUID.randomUUID() + "@example.test"; }

    private void register(String email) throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(java.util.Map.of("email", email, "password", PASSWORD))))
            .andExpect(status().isCreated());
    }

    private MockHttpSession login(String email) throws Exception {
        return (MockHttpSession) mvc.perform(post("/api/auth/login").with(csrf())
            .param("email", email).param("password", PASSWORD))
            .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }

    private MockHttpSession user() throws Exception {
        String email = email();
        register(email);
        return login(email);
    }

    @Test
    void registrationCreatesOneBoardAndHashesPassword() throws Exception {
        String email = email();
        register(email.toUpperCase());
        var account = accounts.findByEmail(email).orElseThrow();
        assertThat(account.getPasswordHash()).doesNotContain(PASSWORD);
        assertThat(passwords.matches(PASSWORD, account.getPasswordHash())).isTrue();
        assertThat(boards.findById(account.getId())).isPresent();
        mvc.perform(get("/api/auth/me").session(login(email.toUpperCase())))
            .andExpect(status().isOk()).andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void anonymousCannotReadOrWriteBoards() throws Exception {
        mvc.perform(get("/api/board")).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/board").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"revision\":0,\"content\":" + BOARD + "}"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void csrfProtectsRegistrationAndLogin() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/login").param("email", email()).param("password", PASSWORD))
            .andExpect(status().isForbidden());
    }

    @Test
    void csrfEndpointWorksWithRealSessionAndHeader() throws Exception {
        var result = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
        var token = json.readTree(result.getResponse().getContentAsString());
        mvc.perform(post("/api/auth/register")
            .session((MockHttpSession) result.getRequest().getSession(false))
            .header(token.path("headerName").asText(), token.path("token").asText())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(java.util.Map.of("email", email(), "password", PASSWORD))))
            .andExpect(status().isCreated());
    }

    @Test
    void rejectsDuplicateEmailAndWeakPassword() throws Exception {
        String email = email();
        register(email);
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(java.util.Map.of("email", email.toUpperCase(), "password", PASSWORD))))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"invalid\",\"password\":\"short\"}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsWrongPasswordAndLogoutEndsSession() throws Exception {
        String email = email();
        register(email);
        mvc.perform(post("/api/auth/login").with(csrf()).param("email", email).param("password", "wrong-password"))
            .andExpect(status().isUnauthorized());
        var session = login(email);
        mvc.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void savesBoardAndKeepsOtherUsersDataSeparate() throws Exception {
        var first = user();
        var second = user();
        mvc.perform(put("/api/board").session(first).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"revision\":0,\"content\":" + BOARD + "}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
        mvc.perform(get("/api/board").session(first)).andExpect(status().isOk())
            .andExpect(jsonPath("$.content.title").value("Личная доска"));
        mvc.perform(get("/api/board").session(second)).andExpect(status().isOk())
            .andExpect(jsonPath("$.content.title").value("Моя доска"))
            .andExpect(jsonPath("$.revision").value(0));
    }

    @Test
    void staleSaveCannotOverwriteNewerBoard() throws Exception {
        var session = user();
        String body = "{\"revision\":0,\"content\":" + BOARD + "}";
        mvc.perform(put("/api/board").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk());
        mvc.perform(put("/api/board").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("BOARD_CONFLICT"));
    }

    @Test
    void rejectsInvalidBoardAndMissingRevision() throws Exception {
        var session = user();
        mvc.perform(put("/api/board").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"revision\":0,\"content\":{\"items\":[]}}"))
            .andExpect(status().isBadRequest());
        mvc.perform(put("/api/board").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"content\":" + BOARD + "}"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/board").session(session)).andExpect(jsonPath("$.revision").value(0));
    }

    @Test
    void servesFrontendAndDoesNotExposeLocalConfiguration() throws Exception {
        mvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("index.html"));
        mvc.perform(get("/index.html")).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("auth-screen")))
            .andExpect(header().exists("Content-Security-Policy"));
        mvc.perform(get("/application-local.properties")).andExpect(status().isUnauthorized());
        mvc.perform(get("/.env")).andExpect(status().isUnauthorized());
        mvc.perform(get("/application-local.properties").session(user())).andExpect(status().isForbidden());
    }
}
