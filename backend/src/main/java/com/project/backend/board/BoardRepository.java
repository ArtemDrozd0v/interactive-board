package com.project.backend.board;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BoardRepository extends JpaRepository<Board, UUID> {
    @Query("select board from Board board, Account account where board.ownerId = account.id and account.email = :email")
    Optional<Board> findByOwnerEmail(String email);
}
