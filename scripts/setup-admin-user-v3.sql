-- This script creates or resets the default admin user
-- Default credentials: username = admin, password = admin123

-- Delete existing admin user if exists
DELETE FROM admin_users WHERE username = 'admin';

-- Insert default admin user with properly hashed password
-- Password: admin123 (hashed with bcrypt, 10 rounds)
INSERT INTO admin_users (username, password_hash) 
VALUES ('admin', '$2a$10$K7KqPZxBm8mYvXvVz5X8qOpN5Y6LqKt7r0l5yB.jqLWjZlZxWn5Xu');

-- Verify the user was created
SELECT id, username, created_at FROM admin_users WHERE username = 'admin';
