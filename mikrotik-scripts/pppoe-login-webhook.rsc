# Mikrotik Script: PPPoE Login Webhook
# Install this script on Mikrotik RouterOS
# This will send HTTP POST to your Node.js server when user logs in

# ============================================
# CONFIGURATION
# ============================================
:local webhookUrl "http://YOUR_SERVER_IP:3000/webhook/pppoe/login"
:local webhookSecret "smartnet-secret-2025"
:local routerName "Mikrotik-Main"

# ============================================
# GET PPPoE SESSION INFO
# ============================================
:local username $user
:local ipAddress $"address"
:local macAddress $"caller-id"
:local sessionId $"session-id"
:local interface $interface

# ============================================
# BUILD JSON PAYLOAD
# ============================================
:local jsonPayload "{\"username\":\"$username\",\"ip\":\"$ipAddress\",\"mac\":\"$macAddress\",\"session_id\":\"$sessionId\",\"router\":\"$routerName\",\"interface\":\"$interface\",\"secret\":\"$webhookSecret\"}"

# ============================================
# SEND WEBHOOK
# ============================================
:log info "PPPoE Login: $username ($ipAddress) - Sending webhook..."

:do {
    /tool fetch url=$webhookUrl mode=http http-method=post http-header-field="Content-Type: application/json" http-data=$jsonPayload keep-result=no
    :log info "PPPoE Login webhook sent successfully for $username"
} on-error={
    :log error "Failed to send PPPoE login webhook for $username"
}
