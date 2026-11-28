package com.eventregistration.backend.ticket.dto;

import java.time.Instant;

public record TicketResponse(String eventTitle, String venue, Instant startsAt, Instant endsAt,
                             String attendeeName, String ticketCode, String qrCode,
                             com.eventregistration.backend.registration.RegistrationStatus status, Integer position, boolean emailQueued) {}
