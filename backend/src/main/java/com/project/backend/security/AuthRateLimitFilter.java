package com.project.backend.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.web.filter.OncePerRequestFilter;

class AuthRateLimitFilter extends OncePerRequestFilter {
    private static final long WINDOW = Duration.ofMinutes(10).toMillis();
    private final Map<String, Bucket> buckets = new HashMap<>();
    private record Bucket(long started, int count) {}

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getMethod().equals("POST") ||
            !(request.getServletPath().equals("/api/auth/login") || request.getServletPath().equals("/api/auth/register"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException {
        if (!allow(request.getRemoteAddr())) {
            response.setHeader("Retry-After", "600");
            SecurityConfig.json(response, 429, "{\"code\":\"TOO_MANY_ATTEMPTS\",\"message\":\"Слишком много попыток. Попробуйте через 10 минут.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private synchronized boolean allow(String ip) {
        long now = System.currentTimeMillis();
        buckets.entrySet().removeIf(entry -> now - entry.getValue().started() >= WINDOW);
        Bucket bucket = buckets.get(ip);
        if (bucket == null && buckets.size() >= 10000) return false;
        if (bucket != null && bucket.count() >= 30) return false;
        buckets.put(ip, new Bucket(bucket == null ? now : bucket.started(), bucket == null ? 1 : bucket.count() + 1));
        return true;
    }
}
