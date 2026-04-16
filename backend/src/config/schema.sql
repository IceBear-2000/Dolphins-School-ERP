-- Schools table
CREATE TABLE IF NOT EXISTS schools (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  contact_number VARCHAR(20),
  email VARCHAR(255),
  principal_name VARCHAR(255),
  affiliation_board VARCHAR(255),
  logo_url TEXT,
  academic_year VARCHAR(20),
  classes_offered TEXT[],
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Roles table
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  is_fixed BOOLEAN DEFAULT false,
  created_by INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Role school mapping
CREATE TABLE IF NOT EXISTS role_schools (
  id SERIAL PRIMARY KEY,
  role_id INTEGER REFERENCES roles(id),
  school_id INTEGER REFERENCES schools(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE,
  mobile VARCHAR(20) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role_id INTEGER REFERENCES roles(id),
  school_id INTEGER REFERENCES schools(id),
  status VARCHAR(20) DEFAULT 'active',
  delete_requested BOOLEAN DEFAULT false,
  delete_requested_by INTEGER,
  delete_requested_at TIMESTAMP,
  last_login TIMESTAMP,
  created_by INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Permissions table
CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  module VARCHAR(100) NOT NULL,
  action VARCHAR(50) NOT NULL,
  description TEXT
);

-- Role permissions
CREATE TABLE IF NOT EXISTS role_permissions (
  id SERIAL PRIMARY KEY,
  role_id INTEGER REFERENCES roles(id),
  permission_id INTEGER REFERENCES permissions(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User custom permissions
CREATE TABLE IF NOT EXISTS user_permissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  permission_id INTEGER REFERENCES permissions(id),
  granted_by INTEGER REFERENCES users(id),
  valid_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  valid_till TIMESTAMP,
  reason TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Activity logs
CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  action VARCHAR(255) NOT NULL,
  module VARCHAR(100),
  old_data JSONB,
  new_data JSONB,
  ip_address VARCHAR(50),
  school_id INTEGER REFERENCES schools(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Default fixed roles insert
INSERT INTO roles (name, is_fixed) VALUES
  ('Super Admin', true),
  ('Branch Admin', true),
  ('Teacher', true),
  ('Student', true),
  ('Parent', true)
ON CONFLICT DO NOTHING;

-- Default permissions insert
INSERT INTO permissions (module, action, description) VALUES
  ('users', 'view', 'Users dekh sakta hai'),
  ('users', 'create', 'Naya user bana sakta hai'),
  ('users', 'edit', 'User edit kar sakta hai'),
  ('users', 'delete', 'User delete request kar sakta hai'),
  ('schools', 'view', 'Schools dekh sakta hai'),
  ('schools', 'create', 'Naya school bana sakta hai'),
  ('schools', 'edit', 'School edit kar sakta hai'),
  ('schools', 'toggle', 'School active/inactive kar sakta hai'),
  ('roles', 'view', 'Roles dekh sakta hai'),
  ('roles', 'create', 'Naya role bana sakta hai'),
  ('roles', 'edit', 'Role edit kar sakta hai'),
  ('roles', 'delete', 'Role delete kar sakta hai'),
  ('permissions', 'view', 'Permissions dekh sakta hai'),
  ('permissions', 'grant', 'Permissions de sakta hai'),
  ('permissions', 'revoke', 'Permissions wapas le sakta hai')
ON CONFLICT DO NOTHING;