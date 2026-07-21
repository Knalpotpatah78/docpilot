import { describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';

describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('getHealth controller', () => {
  it('writes a 200 JSON health payload', async () => {
    const { getHealth } = await import('../controllers/health.controller.js');

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    getHealth({} as never, res as never);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ status: 'ok' });
  });
});
