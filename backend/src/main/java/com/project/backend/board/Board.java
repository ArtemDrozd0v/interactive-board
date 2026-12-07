package com.project.backend.board;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "boards")
public class Board {
    @Id
    @Column(name = "owner_id")
    private UUID ownerId;
    @Column(nullable = false, columnDefinition = "text")
    private String content;
    @Version
    private long revision;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Board() {}

    public Board(UUID ownerId) {
        this.ownerId = ownerId;
        this.content = "{\"version\":2,\"title\":\"Моя доска\",\"camera\":{\"x\":0,\"y\":0,\"scale\":1},\"items\":[]}";
        this.updatedAt = Instant.now();
    }

    public String getContent() { return content; }
    public long getRevision() { return revision; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(String content) {
        this.content = content;
        this.updatedAt = Instant.now();
    }
}
