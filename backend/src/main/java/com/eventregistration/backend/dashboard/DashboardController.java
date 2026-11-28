package com.eventregistration.backend.dashboard;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/staff/dashboard")
@RequiredArgsConstructor
public class DashboardController {
    private final DashboardService dashboard;

    @GetMapping
    List<DashboardService.Statistics> overview() { return dashboard.overview(); }
}
