INSERT INTO fee_types (school_id, name, code, category, frequency, is_system, is_active)
SELECT id, 'Tuition Fee', 'TUITION', 'fixed', 'monthly', true, true FROM schools
ON CONFLICT (school_id, code) DO NOTHING;

INSERT INTO fee_types (school_id, name, code, category, frequency, is_system, is_active)
SELECT id, 'Transport Fee', 'TRANSPORT', 'fixed', 'monthly', true, true FROM schools
ON CONFLICT (school_id, code) DO NOTHING;

INSERT INTO fee_types (school_id, name, code, category, frequency, is_system, is_active)
SELECT id, 'Sports Fee', 'SPORTS', 'fixed', 'monthly', true, true FROM schools
ON CONFLICT (school_id, code) DO NOTHING;

INSERT INTO fee_types (school_id, name, code, category, frequency, is_system, is_active)
SELECT id, 'Admission Fee', 'ADMISSION', 'fixed', 'one_time', true, true FROM schools
ON CONFLICT (school_id, code) DO NOTHING;

INSERT INTO fee_types (school_id, name, code, category, frequency, is_system, is_active)
SELECT id, 'MISC Fee', 'MISC', 'fixed', 'one_time', false, true FROM schools
ON CONFLICT (school_id, code) DO NOTHING;
