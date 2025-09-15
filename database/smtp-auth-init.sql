-- SMTP Authentication Database Initialization
-- This creates tables for SMTP user authentication

CREATE TABLE IF NOT EXISTS smtp_users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    domain VARCHAR(100) NOT NULL,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create default SMTP users for FixiDesk
INSERT INTO smtp_users (email, password, domain, active) VALUES
('noreply@fixidesk.help', 'FixiDesk2024!', 'fixidesk.help', true),
('support@fixidesk.help', 'FixiDesk2024!', 'fixidesk.help', true),
('alerts@fixidesk.help', 'FixiDesk2024!', 'fixidesk.help', true),
('admin@fixidesk.help', 'FixiDesk2024!', 'fixidesk.help', true)
ON CONFLICT (email) DO NOTHING;

-- Create email log table for tracking sent emails
CREATE TABLE IF NOT EXISTS email_logs (
    id SERIAL PRIMARY KEY,
    recipient VARCHAR(255) NOT NULL,
    subject VARCHAR(500),
    template_key VARCHAR(100),
    message_id VARCHAR(255),
    status VARCHAR(50) NOT NULL,
    error_message TEXT,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs(sent_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs(status);
CREATE INDEX IF NOT EXISTS idx_smtp_users_email ON smtp_users(email);
CREATE INDEX IF NOT EXISTS idx_smtp_users_domain ON smtp_users(domain);

-- Grant permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO smtp_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO smtp_user;
