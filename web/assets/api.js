// Global API Wrapper for SmartNet ISP
(function(window) {
    'use strict';
    
    const API_BASE_URL = 'http://localhost:3000/api';
    
    /**
     * Global API wrapper with automatic token injection
     * @param {string} url - API endpoint (e.g., '/dashboard/stats')
     * @param {object} options - Fetch options
     * @returns {Promise} - Response data
     */
    async function api(url, options = {}) {
        // Ensure URL starts with /
        if (!url.startsWith('/')) {
            url = '/' + url;
        }
        
        // Build full URL
        const fullUrl = API_BASE_URL + url;
        
        // Get token from localStorage
        const token = localStorage.getItem('token');
        
        // Setup default options
        const defaultOptions = {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        };
        
        // Merge options
        const finalOptions = { ...defaultOptions, ...options };
        
        // Inject Authorization header if token exists
        if (token) {
            finalOptions.headers['Authorization'] = `Bearer ${token}`;
        }
        
        // If body exists and is object, stringify it
        if (finalOptions.body && typeof finalOptions.body === 'object') {
            finalOptions.body = JSON.stringify(finalOptions.body);
        }
        
        try {
            const response = await fetch(fullUrl, finalOptions);
            
            // Handle non-OK responses
            if (!response.ok) {
                if (response.status === 401) {
                    // Unauthorized - redirect to login
                    console.error('Unauthorized - redirecting to login');
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    window.location.href = '/login.html';
                    throw new Error('Unauthorized');
                }
                
                if (response.status === 403) {
                    throw new Error('Forbidden - Insufficient permissions');
                }
                
                // Try to parse error message
                try {
                    const errorData = await response.json();
                    throw new Error(errorData.message || errorData.error || `HTTP ${response.status}`);
                } catch (e) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }
            }
            
            // Parse JSON response
            const data = await response.json();
            
            // Return data directly if it has success property
            if (data.hasOwnProperty('success')) {
                return data;
            }
            
            // Wrap in standard format if not already
            return {
                success: true,
                data: data
            };
            
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }
    
    /**
     * Shorthand for GET requests
     */
    api.get = function(url, options = {}) {
        return api(url, { ...options, method: 'GET' });
    };
    
    /**
     * Shorthand for POST requests
     */
    api.post = function(url, body, options = {}) {
        return api(url, { ...options, method: 'POST', body });
    };
    
    /**
     * Shorthand for PUT requests
     */
    api.put = function(url, body, options = {}) {
        return api(url, { ...options, method: 'PUT', body });
    };
    
    /**
     * Shorthand for DELETE requests
     */
    api.delete = function(url, options = {}) {
        return api(url, { ...options, method: 'DELETE' });
    };
    
    /**
     * Check if user is authenticated
     */
    api.isAuthenticated = function() {
        return !!localStorage.getItem('token');
    };
    
    /**
     * Get current user
     */
    api.getCurrentUser = function() {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    };
    
    /**
     * Logout
     */
    api.logout = function() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
    };
    
    // Export to window
    window.api = api;
    
    console.log('✅ API wrapper loaded');
    
})(window);
