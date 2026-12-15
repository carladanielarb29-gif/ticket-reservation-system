import { MongoClient } from 'mongodb';

import { connectMongo } from './mongo';

jest.mock('mongodb', () => {
  const db = { databaseName: 'tickets' };
  return {
    MongoClient: jest.fn().mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue(undefined),
      db: jest.fn().mockReturnValue(db),
    })),
  };
});

describe('connectMongo', () => {
  it('connects and returns the client together with the requested database', async () => {
    const { client, db } = await connectMongo('mongodb://localhost:27017', 'tickets');

    expect(MongoClient).toHaveBeenCalledWith('mongodb://localhost:27017', expect.any(Object));
    expect(client.connect).toHaveBeenCalled();
    expect(client.db).toHaveBeenCalledWith('tickets');
    expect(db).toEqual({ databaseName: 'tickets' });
  });
});
