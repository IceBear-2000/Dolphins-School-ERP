const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const authRoutes = require('./src/routes/authRoutes');
const schoolRoutes = require('./src/routes/schoolRoutes');

// Test route
// Routes
app.use('/api/auth', authRoutes);
app.use('/api/schools', schoolRoutes);
app.get('/', (req, res) => {
  res.json({ 
    message: 'School ERP API chal raha hai!',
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
  res.status(404).json({ message: 'Route nahi mili' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Server error aa gaya' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server port ${PORT} pe chal raha hai`);
  console.log(`http://localhost:${PORT}`);
});

module.exports = app;