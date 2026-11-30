import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppController, databaseReachable } from './app.controller';
import { AppService } from './app.service';

function fakeResponse() {
  const res = {
    statusCode: 0,
    headers: {} as Record<string, string>,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    setHeader(name: string, value: string) {
      res.headers[name] = value;
      return res;
    },
  };
  return res;
}

describe('AppController', () => {
  let appController: AppController;
  const query = jest.fn();

  beforeEach(async () => {
    query.mockReset();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: DataSource, useValue: { query } }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return API metadata', () => {
      expect(appController.getHello()).toEqual({
        name: 'Nusantara Play API',
        description: 'Platform Digital Arsip Permainan Rakyat Indonesia',
        version: '1.0.0',
        endpoints: {
          health: '/api/health',
          auth: '/api/auth',
          users: '/api/users',
          daerah: '/api/daerah',
          upload: '/api/upload',
          audit: '/api/audit',
        },
        documentation: 'See README.md for full API documentation',
        status: 'Foundation MVP Complete - Ready for Phase 2',
      });
    });
  });

  describe('health (Phase 31)', () => {
    it('answers 200 ok when the database answers', async () => {
      query.mockResolvedValue([{ '?column?': 1 }]);
      const res = fakeResponse();
      const body = await appController.healthCheck(res as never);
      expect(query).toHaveBeenCalledWith('SELECT 1');
      expect(res.statusCode).toBe(200);
      expect(res.headers['Cache-Control']).toBe('no-store');
      expect(body).toEqual({
        status: 'ok',
        db: 'ok',
        timestamp: expect.any(String),
      });
    });

    it('answers 503 without error details when the database fails', async () => {
      query.mockRejectedValue(
        new Error('connect ECONNREFUSED 10.0.0.5:5432 password=secret'),
      );
      const res = fakeResponse();
      const body = await appController.healthCheck(res as never);
      expect(res.statusCode).toBe(503);
      expect(body).toEqual({
        status: 'error',
        db: 'down',
        timestamp: expect.any(String),
      });
      expect(JSON.stringify(body)).not.toMatch(/ECONNREFUSED|secret|5432/);
    });

    it('reveals no versions', async () => {
      query.mockResolvedValue([]);
      const body = await appController.healthCheck(fakeResponse() as never);
      expect(Object.keys(body).sort()).toEqual(['db', 'status', 'timestamp']);
    });
  });

  describe('databaseReachable', () => {
    it('gives up after the timeout', async () => {
      jest.useFakeTimers();
      try {
        const never = { query: () => new Promise(() => undefined) };
        const result = databaseReachable(never as never, 50);
        jest.advanceTimersByTime(60);
        await expect(result).resolves.toBe(false);
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
