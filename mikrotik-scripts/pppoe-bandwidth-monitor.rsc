# PPPoE Bandwidth Monitor Script
# Runs every 30 seconds to send bandwidth usage to Node.js
# Install: /system scheduler add name=pppoe-bandwidth-monitor interval=30s on-event=pppoe-bandwidth-monitor

:local webhookUrl "http://YOUR_SERVER_IP:3000/webhook/pppoe/update"
:local webhookSecret "smartnet-secret-2025"

# Get all active PPPoE sessions
:foreach session in=[/ppp active find] do={
    :local username [/ppp active get $session name]
    :local uptime [/ppp active get $session uptime]
    :local address [/ppp active get $session address]
    
    # Get traffic statistics
    :local rxBytes 0
    :local txBytes 0
    
    # Try to get bytes from interface
    :local interface ""
    :do {
        :set interface [/ppp active get $session interface]
        :set rxBytes [/interface get $interface rx-byte]
        :set txBytes [/interface get $interface tx-byte]
    } on-error={
        :log warning "Failed to get traffic for $username"
    }
    
    # Send to webhook
    :local postData "username=$username&rx_bytes=$rxBytes&tx_bytes=$txBytes&uptime=$uptime&secret=$webhookSecret"
    
    :do {
        /tool fetch url=$webhookUrl mode=http http-method=post http-data=$postData keep-result=no
        :log info "Bandwidth update sent for $username: RX=$rxBytes TX=$txBytes"
    } on-error={
        :log error "Failed to send bandwidth update for $username"
    }
    
    # Small delay between requests
    :delay 100ms
}

:log info "Bandwidth monitor cycle completed"
