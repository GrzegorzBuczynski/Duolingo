package com.mojelingo.auth;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.mojelingo.user.User;

public interface InviteCodeRepository extends JpaRepository<InviteCode, Long> {

    List<InviteCode> findAllByOrderByCreatedAtDesc();

    /**
     * Zuzycie kodu jednym warunkowym UPDATE: 1 - kod byl wazny i jest teraz zuzyty przez user, 0 - nie ma takiego,
     * zuzyty, uniewazniony albo wygasly. Dwie rownolegle rejestracje z tym samym kodem - tylko jedna dostaje 1.
     */
    @Modifying
    @Query("UPDATE InviteCode c SET c.usedBy = :user, c.usedAt = :now WHERE c.codeHash = :hash AND c.usedAt IS NULL"
            + " AND c.revokedAt IS NULL AND (c.expiresAt IS NULL OR c.expiresAt > :now)")
    int consume(@Param("hash") String hash, @Param("user") User user, @Param("now") Instant now);
}
