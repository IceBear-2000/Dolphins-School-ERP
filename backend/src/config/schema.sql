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
  subscription_amount NUMERIC(12,2),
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
  must_change_password BOOLEAN DEFAULT false,
  failed_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMP,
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
  ('users', 'view', 'Can view users'),
  ('users', 'create', 'Can create new users'),
  ('users', 'edit', 'Can edit users'),
  ('users', 'delete', 'Can request user deletion'),
  ('schools', 'view', 'Can view schools'),
  ('schools', 'create', 'Can create new schools'),
  ('schools', 'edit', 'Can edit schools'),
  ('schools', 'toggle', 'Can toggle school status'),
  ('roles', 'view', 'Can view roles'),
  ('roles', 'create', 'Can create new roles'),
  ('roles', 'edit', 'Can edit roles'),
  ('roles', 'delete', 'Can delete roles'),
  ('permissions', 'view', 'Can view permissions'),
  ('permissions', 'grant', 'Can grant permissions'),
  ('permissions', 'revoke', 'Can revoke permissions')
ON CONFLICT DO NOTHING;

-- ─── Module 2: Academic Structure ────────────────────────────────────────────

-- Classes table
CREATE TABLE IF NOT EXISTS classes (
  id SERIAL PRIMARY KEY,
  school_id INTEGER REFERENCES schools(id),
  name VARCHAR(50) NOT NULL,
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sections table
CREATE TABLE IF NOT EXISTS sections (
  id SERIAL PRIMARY KEY,
  class_id INTEGER REFERENCES classes(id),
  school_id INTEGER REFERENCES schools(id),
  name VARCHAR(10) NOT NULL,
  class_teacher_id INTEGER REFERENCES users(id),
  max_students INTEGER DEFAULT 40,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Students table
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  school_id INTEGER REFERENCES schools(id),
  enrollment_no VARCHAR(50) UNIQUE,
  admission_no VARCHAR(50),
  admission_date DATE,
  academic_year VARCHAR(20),
  class_id INTEGER REFERENCES classes(id),
  section_id INTEGER REFERENCES sections(id),

  -- Basic details
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100),
  dob DATE,
  gender VARCHAR(10),
  photo TEXT,
  blood_group VARCHAR(5),
  religion VARCHAR(50),
  caste VARCHAR(50),
  category VARCHAR(20),
  aadhar_no VARCHAR(20),
  mobile VARCHAR(20),
  email VARCHAR(255),

  -- Family details
  father_name VARCHAR(100),
  father_mobile VARCHAR(20),
  father_email VARCHAR(100),
  father_occupation VARCHAR(100),
  father_photo TEXT,

  mother_name VARCHAR(100),
  mother_mobile VARCHAR(20),
  mother_email VARCHAR(100),
  mother_occupation VARCHAR(100),
  mother_photo TEXT,

  guardian_name VARCHAR(100),
  guardian_mobile VARCHAR(20),
  guardian_relation VARCHAR(50),
  annual_income VARCHAR(50),

  -- Address
  current_address TEXT,
  current_city VARCHAR(100),
  current_state VARCHAR(100),
  current_pincode VARCHAR(10),
  permanent_address TEXT,
  permanent_city VARCHAR(100),
  permanent_state VARCHAR(100),
  permanent_pincode VARCHAR(10),

  -- Previous school
  previous_school VARCHAR(255),
  previous_board VARCHAR(100),
  previous_class VARCHAR(50),
  tc_number VARCHAR(50),
  tc_date DATE,

  -- Status
  status VARCHAR(20) DEFAULT 'active',
  left_date DATE,
  left_reason TEXT,

  created_by INTEGER REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Student documents table
CREATE TABLE IF NOT EXISTS student_documents (
  id SERIAL PRIMARY KEY,
  student_id INTEGER REFERENCES students(id),
  document_type VARCHAR(100),
  document_name VARCHAR(255),
  document_url TEXT,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Missing columns on students (added after initial schema)
ALTER TABLE students ADD COLUMN IF NOT EXISTS sr_no VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS roll_no VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS is_pre_registered BOOLEAN DEFAULT false;
ALTER TABLE students ADD COLUMN IF NOT EXISTS pre_registration_no VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS belongs_to VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS mark_of_identification TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS is_handicapped BOOLEAN DEFAULT false;
ALTER TABLE students ADD COLUMN IF NOT EXISTS student_aadhar_no VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS student_aadhar_front TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS student_aadhar_back TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_certificate_no VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_certificate TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS pan_no VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS school_email VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS personal_email VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS student_remarks TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS place_of_birth VARCHAR(100);
ALTER TABLE students ADD COLUMN IF NOT EXISTS father_occupation_details TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS father_aadhar_no VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS father_aadhar_front TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS father_aadhar_back TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_occupation_details TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_aadhar_no VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_aadhar_front TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_aadhar_back TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_address TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_photo TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS last_tc TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS admission_form TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS affidavit TEXT;

-- ─── Module 3: Attendance ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS attendance (
  id         SERIAL PRIMARY KEY,
  school_id  INTEGER REFERENCES schools(id),
  class_id   INTEGER REFERENCES classes(id),
  section_id INTEGER REFERENCES sections(id),
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  date       DATE        NOT NULL,
  status     VARCHAR(20) NOT NULL DEFAULT 'present',
  remarks    TEXT,
  marked_by  INTEGER REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(student_id, date)
);

CREATE TABLE IF NOT EXISTS leaves (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER REFERENCES schools(id),
  student_id  INTEGER REFERENCES students(id) ON DELETE CASCADE,
  from_date   DATE NOT NULL,
  to_date     DATE NOT NULL,
  reason      TEXT,
  status      VARCHAR(20) DEFAULT 'pending',
  approved_by INTEGER REFERENCES users(id),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS holidays (
  id            SERIAL PRIMARY KEY,
  school_id     INTEGER REFERENCES schools(id),
  date          DATE NOT NULL,
  name          VARCHAR(255) NOT NULL,
  type          VARCHAR(50) DEFAULT 'holiday',
  academic_year VARCHAR(20),
  created_by    INTEGER REFERENCES users(id),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(school_id, date)
);