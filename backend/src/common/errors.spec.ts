import { Request, Response, NextFunction } from 'express';
import { errorHandler, HttpError } from './errors';

describe('HttpError', () => {
  it('preserves the HTTP status and message', () => {
    const error = new HttpError(422, 'Invalid input');

    expect(error.status).toBe(422);
    expect(error.message).toBe('Invalid input');
    expect(error).toBeInstanceOf(Error);
  });
});

describe('errorHandler', () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

  beforeEach(() => {
    req = {} as Request;
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as unknown as Response;
    next = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the status and message for HttpError', () => {
    errorHandler(new HttpError(403, 'Forbidden'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: 'Forbidden' });
  });

  it('returns validation issues as HTTP 400', () => {
    const issues = [{ message: 'Required field missing' }];

    errorHandler({ issues }, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Validation failed',
      details: issues,
    });
  });

  it.each([
    ['P2002', 409, 'A record with this unique value already exists'],
    ['P2025', 404, 'Requested record was not found'],
    ['P2003', 409, 'This record is referenced by existing data and cannot be changed'],
  ])('maps Prisma error %s to HTTP %s', (code, status, message) => {
    errorHandler({ code }, req, res, next);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ error: message });
  });

  it('returns HTTP 500 for an unknown Error', () => {
    const error = new Error('Unexpected failure');
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    errorHandler(error, req, res, next);

    expect(consoleSpy).toHaveBeenCalledWith(error);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });

  it('returns HTTP 500 for null', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    errorHandler(null, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });

  it('returns HTTP 500 for an unrecognized Prisma code', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    errorHandler({ code: 'P9999' }, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });
});
