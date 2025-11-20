# Mikrotik Script: PPPoE Logout Webhook
# Install this script on Mikrotik RouterOS
# This will send HTTP POST to your Node.js server when user logs out

# ============================================
# CONFIGURATION
# ============================================
:local webhookUrl "http://YOUR_SERVER_IP:3000/webhook/pppoe/logout"
:local webhookSecret "smartnet-secret-2025"
:local routerName "Mikrotik-Main"

# ============================================
# GET PPPoE SESSION INFO
# ============================================
:local username $user
:local uptime $"uptime"
:local reason $"terminate-cause"

# ============================================
# BUILD JSON PAYLOAD
# ============================================
:local jsonPayload "{\"username\":\"$username\",\"router\":\"$routerName\",\"uptime\":\"$uptime\",\"reason\":\"$reason\",\"secret\":\"$webhookSecret\"}"

# ============================================
# SEND WEBHOOK
# ============================================
:log info "PPPoE Logout: $username (uptime: $uptime) - Sending webhook..."

:do {
    /tool fetch url=$webhookUrl mode=http http-method=post http-header-field="Content-Type: application/json" http-data=$jsonPayload keep-result=no
    :log info "PPPoE Logout webhook sent successfully for $username"
} on-error={
    :log error "Failed to send PPPoE logout webhook for $username"
}
