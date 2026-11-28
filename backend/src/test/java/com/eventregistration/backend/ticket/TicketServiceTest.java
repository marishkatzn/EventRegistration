package com.eventregistration.backend.ticket;

import com.google.zxing.*;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import org.junit.jupiter.api.Test;
import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
import java.util.Base64;
import static org.junit.jupiter.api.Assertions.*;

class TicketServiceTest {
    @Test
    void qrPngDecodesToTicketCodeOnly() throws Exception {
        var tickets = new TicketService(null);
        var code = tickets.newCode();
        assertTrue(code.matches("EVT-[0-9A-F]{32}"));
        var data = tickets.qr(code);
        var png = Base64.getDecoder().decode(data.substring(data.indexOf(',') + 1));
        var source = new BufferedImageLuminanceSource(ImageIO.read(new ByteArrayInputStream(png)));
        var decoded = new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(source)));
        assertEquals(code, decoded.getText());
    }
}
