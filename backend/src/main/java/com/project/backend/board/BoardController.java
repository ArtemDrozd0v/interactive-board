package com.project.backend.board;

import com.project.backend.web.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.security.Principal;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/board")
public class BoardController {
    private final BoardRepository boards;
    private final BoardValidator validator;
    private final ObjectMapper json;

    public BoardController(BoardRepository boards, BoardValidator validator, ObjectMapper json) {
        this.boards = boards;
        this.validator = validator;
        this.json = json;
    }

    public record BoardResponse(JsonNode content, long revision, Instant updatedAt) {}
    public record SaveResponse(long revision, Instant updatedAt) {}
    public record BoardRequest(@NotNull JsonNode content, @NotNull @PositiveOrZero Long revision) {}

    @GetMapping
    @Transactional(readOnly = true)
    public BoardResponse load(Principal principal) {
        Board board = ownBoard(principal);
        return new BoardResponse(json.readTree(board.getContent()), board.getRevision(), board.getUpdatedAt());
    }

    @PutMapping
    @Transactional
    public SaveResponse save(Principal principal, @Valid @RequestBody BoardRequest request) {
        String content = validator.validateAndSerialize(request.content());
        Board board = ownBoard(principal);
        if (board.getRevision() != request.revision()) {
            throw new ApiException(HttpStatus.CONFLICT, "BOARD_CONFLICT", "Доска изменена в другой вкладке. Обновите страницу и выберите нужную версию.");
        }
        board.update(content);
        boards.flush();
        return new SaveResponse(board.getRevision(), board.getUpdatedAt());
    }

    private Board ownBoard(Principal principal) {
        return boards.findByOwnerEmail(principal.getName())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BOARD_NOT_FOUND", "Доска не найдена."));
    }
}
