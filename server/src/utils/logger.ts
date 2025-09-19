// Structured logging system
// Provides consistent logging across the application

import { createLogger, format, transports, Logger } from 'winston';

const { combine, timestamp, printf, colorize, errors } = format;

// Custom log format
const logFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  let log = `${timestamp} [${level}]: ${message}`;

  // Add metadata if present
  if (Object.keys(meta).length > 0) {
    log += ` | ${JSON.stringify(meta)}`;
  }

  // Add stack trace for errors
  if (stack) {
    log += `\n${stack}`;
  }

  return log;
});

// Create logger instance
export const logger: Logger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    logFormat
  ),
  transports: [
    // Console transport for development
    new transports.Console({
      format: combine(
        colorize(),
        logFormat
      )
    }),

    // File transport for production
    ...(process.env.NODE_ENV === 'production' ? [
      new transports.File({
        filename: 'logs/error.log',
        level: 'error',
        format: combine(
          timestamp(),
          errors({ stack: true }),
          logFormat
        )
      }),
      new transports.File({
        filename: 'logs/combined.log',
        format: combine(
          timestamp(),
          logFormat
        )
      })
    ] : [])
  ],
  exceptionHandlers: [
    new transports.File({ filename: 'logs/exceptions.log' })
  ],
  rejectionHandlers: [
    new transports.File({ filename: 'logs/rejections.log' })
  ]
});

// Specialized loggers for different contexts
export const createContextLogger = (context: string) => ({
  info: (message: string, meta?: any) => logger.info(`[${context}] ${message}`, meta),
  warn: (message: string, meta?: any) => logger.warn(`[${context}] ${message}`, meta),
  error: (message: string, meta?: any) => logger.error(`[${context}] ${message}`, meta),
  debug: (message: string, meta?: any) => logger.debug(`[${context}] ${message}`, meta),
});

// Game-specific loggers
export const gameLogger = createContextLogger('GAME');
export const discordLogger = createContextLogger('DISCORD');
export const databaseLogger = createContextLogger('DATABASE');
export const economyLogger = createContextLogger('ECONOMY');

// Performance logging
export const performanceLogger = {
  start: (operation: string) => {
    const startTime = Date.now();
    return {
      end: (meta?: any) => {
        const duration = Date.now() - startTime;
        logger.info(`[PERF] ${operation} completed in ${duration}ms`, meta);
        return duration;
      }
    };
  }
};

// Error boundary logging
export const logError = (error: Error, context?: string, meta?: any) => {
  const errorContext = context || 'UNKNOWN';
  logger.error(`[${errorContext}] ${error.message}`, {
    ...meta,
    stack: error.stack,
    name: error.name
  });
};

// Request logging middleware helper
export const logRequest = (req: any, res: any, next?: any) => {
  const start = Date.now();
  logger.info('Request received', {
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip
  });

  if (next) {
    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.info('Request completed', {
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        duration: `${duration}ms`
      });
    });
    next();
  }
};