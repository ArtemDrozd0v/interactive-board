package com.project.backend.account;

import com.project.backend.board.Board;
import com.project.backend.board.BoardRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AccountRepository accounts;
    private final BoardRepository boards;
    private final PasswordEncoder passwords;

    public AuthController(AccountRepository accounts, BoardRepository boards, PasswordEncoder passwords) {
        this.accounts = accounts;
        this.boards = boards;
        this.passwords = passwords;
    }

    public record RegisterRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 10, max = 128) String password
    ) {}
    public record UserResponse(String email) {}
    public record CsrfResponse(String token, String headerName) {}

    @GetMapping("/csrf")
    public CsrfResponse csrf(CsrfToken token) {
        return new CsrfResponse(token.getToken(), token.getHeaderName());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public void register(@Valid @RequestBody RegisterRequest request) {
        Account account = accounts.saveAndFlush(new Account(request.email(), passwords.encode(request.password())));
        boards.save(new Board(account.getId()));
    }

    @GetMapping("/me")
    public UserResponse me(Principal principal) { return new UserResponse(principal.getName()); }
}
