const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
const authRoutes = require('./src/routes/authRoutes');
const schoolRoutes = require('./src/routes/schoolRoutes');
const userRoutes = require('./src/routes/userRoutes');
const roleRoutes = require('./src/routes/roleRoutes');
const permissionRoutes = require('./src/routes/permissionRoutes');
const activityRoutes = require('./src/routes/activityRoutes');
const classRoutes    = require('./src/routes/classRoutes');
const studentRoutes  = require('./src/routes/studentRoutes');
const tcRoutes         = require('./src/routes/tcRoutes');
const promotionRoutes  = require('./src/routes/promotionRoutes');
const attendanceRoutes = require('./src/routes/attendanceRoutes');
const feeRoutes        = require('./src/routes/feeRoutes');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/schools', schoolRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/activity-logs', activityRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/tc', tcRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/fee', feeRoutes);
app.get('/', (req, res) => {
  res.json({
    message: 'School ERP API is running!',
    version: '1.0.0',
    status: 'active'
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});

module.exports = app;
