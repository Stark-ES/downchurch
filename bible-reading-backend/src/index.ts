// ============================================
// FILE: src/index.ts (수정됨 - 모든 라우트 등록)
// ============================================
import express, { Application } from 'express';
import cors from 'cors';
import { ENV, validateEnv } from './config/env';
import { errorHandler } from './middleware/errorHandler';

// Routes
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import readingRoutes from './routes/readingRoutes';
import reflectionRoutes from './routes/reflectionRoutes';
import qtRoutes from './routes/qtRoutes';
import followRoutes from './routes/followRoutes';
import groupRoutes from './routes/groupRoutes';
import socialRoutes from './routes/socialRoutes';
import xpRoutes from './routes/xpRoutes';
import notificationRoutes from './routes/notificationRoutes';
import statsRoutes from './routes/statsRoutes';
import highlightRoutes from './routes/highlightRoutes';
import badgeRoutes from './routes/badgeRoutes';

const app: Application = express();

// 환경 변수 검증
try {
  validateEnv();
} catch (error) {
  console.error(error);
  process.exit(1);
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request Logging (개발 환경)
if (ENV.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`);
    next();
  });
}

// Health Check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    environment: ENV.NODE_ENV,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/reading', readingRoutes);
app.use('/api/reflections', reflectionRoutes);
app.use('/api/qt', qtRoutes);
app.use('/api/follows', followRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/xp', xpRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/highlights', highlightRoutes);
app.use('/api/badges', badgeRoutes);


// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: '요청한 리소스를 찾을 수 없습니다',
    },
  });
});

// Error Handler
app.use(errorHandler);

// Start Server
const PORT = ENV.PORT;

app.listen(PORT, () => {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🚀 Bible Reading API Server Started!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📝 Environment: ${ENV.NODE_ENV}`);
  console.log(`🔗 Server URL: http://localhost:${PORT}`);
  console.log(`🏥 Health Check: http://localhost:${PORT}/health`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
});

export default app;