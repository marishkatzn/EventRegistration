param(
    [Parameter(Mandatory = $true)][string]$BaseUri,
    [string]$Username = 'demo.organizer',
    [securestring]$StaffPassword
)

$ErrorActionPreference = 'Stop'
$api = $BaseUri.TrimEnd('/') + '/api'
$guest = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$staff = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$tag = [guid]::NewGuid().ToString('N').Substring(0, 10)
$manila = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'Singapore Standard Time')
$password = if ($StaffPassword) { [Net.NetworkCredential]::new('', $StaffPassword).Password } else { 'organizer.2026' }

function Send($Session, $Path, $Body, $Method = 'Post', $Form = $false) {
    $token = Invoke-RestMethod "$api/auth/csrf" -WebSession $Session
    $headers = @{}
    $headers[$token.headerName] = $token.token
    $params = @{ Uri = "$api$Path"; Method = $Method; WebSession = $Session; Headers = $headers }
    if ($Form) {
        $params.ContentType = 'application/x-www-form-urlencoded'
        $params.Body = $Body
    } elseif ($null -ne $Body) {
        $params.ContentType = 'application/json; charset=utf-8'
        $params.Body = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $Body -Compress))
    }
    try {
        $response = Invoke-WebRequest @params -UseBasicParsing
        if ($response.RawContentStream.Length) {
            [Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray()) | ConvertFrom-Json
        }
    } catch {
        Write-Verbose "$Method ${Path}: $($_.ErrorDetails.Message)"
        throw
    }
}

function Check($Id, $Condition) {
    if (!$Condition) { throw "FAIL $Id" }
    Write-Output "PASS $Id"
}

function Expect($Id, $Status, [scriptblock]$Call) {
    try { $null = & $Call } catch {
        Check $Id ([int]$_.Exception.Response.StatusCode -eq $Status)
        return
    }
    throw "FAIL $Id (expected HTTP $Status)"
}

function Registration($Name, $Index) {
    @{fullName = $Name; email = "level2-$tag-$Index@example.com"; mobile = '09171234567'}
}

function Lookup($Row, $Ticket) { @{email = $Row.email; ticketCode = $Ticket.ticketCode} }

$null = Send $staff '/auth/login' @{username = $Username; password = $password} 'Post' $true
Check 'L1-AUTH' ((Invoke-RestMethod "$api/auth/session" -WebSession $staff).username -eq $Username)
$draft = @{
    title = "Level 2 verification $tag"; venue = 'Verification Hall'; description = 'Fictional acceptance fixture'
    date = $manila.ToString('yyyy-MM-dd'); startTime = '00:00'; endTime = '23:59:59'; capacity = 1; status = 'DRAFT'
}
$event = Send $staff '/staff/events' $draft
$id = $event.id
$finished = $false
try {
$public = "/events/$id"
$private = "/staff/events/$id"
Check 'E01' ($event.publicationStatus -eq 'DRAFT' -and !!$id)
$listed = Invoke-RestMethod "$api/events"
Check 'E02-LIST' ($id -notin @($listed | ForEach-Object id))
Expect 'E02-DETAIL' 404 { Invoke-RestMethod "$api$public" }
$published = Send $staff "$private/publish"
Check 'E03' ($published.publicationStatus -eq 'PUBLISHED')
Check 'E04' ((Invoke-RestMethod "$api$public").id -eq $id -and
    $id -in @((Invoke-RestMethod "$api/events") | ForEach-Object id))
$bad = $draft.Clone()
$bad.startTime = '12:00'
$bad.endTime = '09:00'
Expect 'E05' 400 { Send $staff '/staff/events' $bad }
$bad = $draft.Clone()
$bad.capacity = 0
Expect 'E06' 400 { Send $staff '/staff/events' $bad }
$future = $draft.Clone()
$future.date = $manila.AddDays(2).ToString('yyyy-MM-dd')
$future.title = "Level 2 future verification $tag"
$future.status = 'PUBLISHED'
$futureEvent = Send $staff '/staff/events' $future

$one = Registration "=SUM(1,2) $([char]0x00C1)lvarez" 1
$two = Registration 'Queue First' 2
$three = Registration 'Queue Second' 3
$ticket = Send $guest "$public/registrations" $one
Check 'W01' ($ticket.status -eq 'CONFIRMED' -and (Invoke-RestMethod "$api$public").status -eq 'FULL')
Check 'L1-QR' ($ticket.qrCode -like 'data:image/png;base64,*')
Expect 'L1-DUP' 409 { Send $guest "$public/registrations" $one }
Expect 'L1-VALIDATION' 400 { Send $guest "$public/registrations" @{fullName='Validation';email='invalid';mobile='0917123456'} }
Expect 'L1-FULL' 409 { Send $guest "$public/registrations" $two }
$first = Send $guest "$public/waitlist" $two
$second = Send $guest "$public/waitlist" $three
Check 'W02' ($first.status -eq 'WAITLISTED' -and !$first.qrCode)
Check 'W03' ($first.position -eq 1 -and $second.position -eq 2)
Expect 'W04' 409 { Send $guest "$public/waitlist" $two }
Check 'W05' ((Invoke-RestMethod "$api$public").registered -eq 1)
$queued = Send $staff "$private/check-in" @{ticketCode=$first.ticketCode}
Check 'W06' ($queued.status -eq 'WAITLISTED')
Check 'W07' ($queued.message -eq "On waitlist $([char]0x2014) not confirmed")
Check 'W-LOOKUP' ((Send $guest '/tickets/lookup' (Lookup $two $first)).position -eq 1)
Check 'L1-LOOKUP' ((Send $guest '/tickets/lookup' (Lookup $one $ticket)).ticketCode -eq $ticket.ticketCode)
Expect 'L1-LOOKUP-INVALID' 404 { Send $guest '/tickets/lookup' @{ticketCode=$ticket.ticketCode;email='wrong@example.com'} }

Expect 'C06' 404 { Send $guest '/tickets/cancel' @{ticketCode=$ticket.ticketCode;email='wrong@example.com'} }
$cancelled = Send $guest '/tickets/cancel' (Lookup $one $ticket)
Check 'C01' ($cancelled.status -eq 'CANCELLED' -and !$cancelled.qrCode)
Check 'W08' ($cancelled.status -eq 'CANCELLED')
Check 'C03' ((Invoke-RestMethod "$api$public").remaining -eq 1)
Check 'W09' ((Invoke-RestMethod "$api$public").remaining -eq 1)
$null = Send $guest '/tickets/cancel' (Lookup $one $ticket)
Check 'C08' ((Invoke-RestMethod "$api$public").remaining -eq 1)
Check 'C04' ((Send $staff "$private/check-in" @{ticketCode=$ticket.ticketCode}).status -eq 'CANCELLED')
$null = Send $staff "$private/waitlist/promote"
$promoted = Send $guest '/tickets/lookup' (Lookup $two $first)
Check 'W10' ($promoted.ticketCode -eq $first.ticketCode -and $promoted.status -eq 'CONFIRMED')
Check 'W11' ($promoted.status -eq 'CONFIRMED')
Check 'W12' ($promoted.qrCode -like 'data:image/png;base64,*')
Check 'W14' ((Send $guest '/tickets/lookup' (Lookup $three $second)).position -eq 1)
$check = Send $staff "$private/check-in" @{ticketCode=$first.ticketCode}
Check 'W13' ($check.status -eq 'CHECKED_IN' -and $check.attendeeName -eq $two.fullName)
$repeat = Send $staff "$private/check-in" @{ticketCode=$first.ticketCode}
Check 'L1-REPEAT' ($repeat.status -eq 'ALREADY_CHECKED_IN' -and $repeat.checkedInAt -eq $check.checkedInAt)
Check 'L1-INVALID' ((Send $staff "$private/check-in" @{ticketCode='INVALID'}).status -eq 'INVALID_TICKET')
Check 'L1-WRONG-EVENT' ((Send $staff "/staff/events/$($futureEvent.id)/check-in" @{ticketCode=$first.ticketCode}).status -eq 'INVALID_TICKET')
Expect 'C05' 409 { Send $guest '/tickets/cancel' (Lookup $two $first) }
$totals = Invoke-RestMethod "$api$private/check-in/count" -WebSession $staff
Check 'D05' ($totals.checkedIn -eq 1 -and $totals.registered -eq 1)

$edit = $draft.Clone()
$edit.status = 'PUBLISHED'
$edit.capacity = 2
$edit.venue = 'Updated Verification Hall'
$edited = Send $staff $private $edit 'Put'
Check 'E-EDIT' ($edited.venue -eq $edit.venue -and $edited.capacity -eq 2)
$reregistered = Send $guest "$public/registrations" $one
Check 'C07' ($reregistered.status -eq 'CONFIRMED' -and $reregistered.ticketCode -ne $ticket.ticketCode)
$edit.capacity = 1
Expect 'E07' 409 { Send $staff $private $edit 'Put' }
$dashboard = Invoke-RestMethod "$api/staff/dashboard" -WebSession $staff
$stats = $dashboard | Where-Object { $_.event.id -eq $id }
$futureStats = $dashboard | Where-Object { $_.event.id -eq $futureEvent.id }
$list = Invoke-RestMethod "$api$private/attendees" -WebSession $staff
Check 'L1-ATTENDEES' ($list.attendees.Count -eq 4 -and $list.registered -eq 2)
Check 'D01' ($stats.event.capacity -eq 2 -and $stats.event.remaining -eq 0 -and $stats.event.registered -eq $list.registered)
Check 'D02' ($stats.confirmed -eq 1 -and $stats.checkedIn -eq $list.checkedIn -and $list.checkedIn -eq 1)
Check 'D03' ($stats.waitlisted -eq 1 -and $stats.cancelled -eq 1)
Check 'D04' ($stats.noShows -eq 1 -and $null -eq $futureStats.noShows)
$csv = Invoke-WebRequest "$api$private/attendees.csv" -UseBasicParsing -WebSession $staff
$csvText = [Text.Encoding]::UTF8.GetString($csv.RawContentStream.ToArray())
Check 'D06' ($csv.Headers['Content-Disposition'] -like '*-attendees.csv*' -and
    $csvText.Contains("$([char]0x00C1)lvarez") -and $csvText.Contains('"' + "'" + '=SUM(1,2)') -and
    $csvText.Contains('09171234567') -and $csvText.Contains('WAITLISTED') -and $csvText.Contains('CANCELLED'))
Expect 'D08' 401 { Invoke-RestMethod "$api$private/attendees.csv" }
Expect 'L1-UNAUTHORIZED' 401 { Invoke-RestMethod "$api$private/attendees" }

$null = Send $staff "$private/attendees/$($first.ticketCode)/undo-check-in"
$undone = Send $guest '/tickets/lookup' (Lookup $two $first)
Check 'U01' ($undone.status -eq 'CONFIRMED')
Check 'U02' ($undone.status -eq 'CONFIRMED')
$totals = Invoke-RestMethod "$api$private/check-in/count" -WebSession $staff
Check 'U04' ($totals.checkedIn -eq 0 -and $totals.registered -eq 2)
Expect 'U06' 409 { Send $staff "$private/attendees/$($first.ticketCode)/undo-check-in" }
Check 'U05' ((Send $staff "$private/check-in" @{ticketCode=$first.ticketCode}).status -eq 'CHECKED_IN')
$null = Send $staff "$private/attendees/$($second.ticketCode)/cancel"
Check 'C02' ((Send $guest '/tickets/lookup' (Lookup $three $second)).status -eq 'CANCELLED' -and
    (Invoke-RestMethod "$api$public").remaining -eq 0)
$null = Send $staff "$private/close"
Expect 'E08' 409 { Send $guest "$public/registrations" (Registration 'Closed fixture' 4) }
Expect 'E08-WAITLIST' 409 { Send $guest "$public/waitlist" (Registration 'Closed fixture' 4) }
Check 'E-CLOSED-LOOKUP' ((Send $guest '/tickets/lookup' (Lookup $two $first)).status -eq 'CHECKED_IN')
$null = Send $staff "/staff/events/$($futureEvent.id)/close"
$null = Send $staff '/auth/logout'
Expect 'L1-LOGOUT' 401 { Invoke-RestMethod "$api/auth/session" -WebSession $staff }
$finished = $true
"Fixture prefix: Level 2 verification $tag"
} finally {
    if (!$finished) {
        foreach ($fixtureId in @($id, $futureEvent.id)) {
            if ($fixtureId) {
                try { $null = Send $staff "/staff/events/$fixtureId/close" } catch {
                    Write-Warning "Could not close verification fixture $fixtureId"
                }
            }
        }
    }
}

