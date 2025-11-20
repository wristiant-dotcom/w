-- Add username column to router_list table
USE smartnet_isp;

ALTER TABLE router_list 
ADD COLUMN username VARCHAR(50) DEFAULT 'admin' AFTER api_port;

-- Update existing routers to have default username
UPDATE router_list SET username = 'admin' WHERE username IS NULL;
