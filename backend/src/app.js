const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const corsOptions = require('./config/cors');
const env = require('./config/env');
const apiV1Routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Trust first reverse-proxy hop (Render/Nginx) so req.ip reflects real client IP for rate limiting
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

// Root health alias for infrastructure probes
app.use('/health', require('./routes/health.routes'));

// Versioned REST API
app.use('/api/v1', apiV1Routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
