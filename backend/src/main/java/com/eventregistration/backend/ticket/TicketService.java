package com.eventregistration.backend.ticket;

import com.eventregistration.backend.registration.*;
import com.eventregistration.backend.registration.dto.RegisterRequest;
import com.eventregistration.backend.ticket.dto.*;
import com.google.zxing.*;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.qrcode.QRCodeWriter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.io.*;
import java.security.SecureRandom;
import java.util.*;
import static com.eventregistration.backend.registration.RegistrationStatus.*;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
@RequiredArgsConstructor
public class TicketService {
    private final RegistrationRepository registrations;
    private final SecureRandom random = new SecureRandom();

    public String newCode() {
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        return "EVT-" + HexFormat.of().withUpperCase().formatHex(bytes);
    }

    public static String normalizeCode(String code) {
        return code == null ? "" : code.strip().toUpperCase(Locale.ROOT);
    }

    @Transactional(readOnly = true)
    public TicketResponse lookup(TicketLookup request) {
        return render(find(request));
    }

    public Registration find(TicketLookup request) {
        return registrations.findByTicketCodeAndEmail(normalizeCode(request.ticketCode()),
                RegisterRequest.normalizeEmail(request.email()))
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Ticket not found"));
    }

    public TicketResponse render(Registration registration) {
        return render(registration, false);
    }

    public TicketResponse render(Registration registration, boolean emailQueued) {
        var event = registration.getEvent();
        Integer position = null;
        if (registration.getStatus() == WAITLISTED) {
            var queue = registrations.findByEventIdAndStatusOrderByRegisteredAtAscIdAsc(event.getId(), WAITLISTED);
            for (int index = 0; index < queue.size(); index++) {
                if (queue.get(index).getId().equals(registration.getId())) {
                    position = index + 1;
                    break;
                }
            }
        }
        String image = registration.getStatus() == CONFIRMED || registration.getStatus() == CHECKED_IN
                ? qr(registration.getTicketCode()) : null;
        return new TicketResponse(event.getTitle(), event.getVenue(), event.getStartsAt(), event.getEndsAt(),
                registration.getFullName(), registration.getTicketCode(), image, registration.getStatus(), position, emailQueued);
    }

    String qr(String code) {
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(qrPng(code));
    }

    public static byte[] qrPng(String code) {
        try {
            var matrix = new QRCodeWriter().encode(code, BarcodeFormat.QR_CODE, 300, 300);
            var png = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", png);
            return png.toByteArray();
        } catch (IOException | WriterException error) {
            throw new IllegalStateException("Could not generate ticket QR", error);
        }
    }
}
