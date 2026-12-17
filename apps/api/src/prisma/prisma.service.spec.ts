import { PrismaService } from './prisma.service';

describe('PrismaService start', () => {
  const start = (connect: jest.Mock, tries = 3) =>
    PrismaService.prototype.onModuleInit.call({ $connect: connect } as unknown as PrismaService, tries, 1);

  it('tries again when the database is not there yet', async () => {
    const connect = jest.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined);
    await start(connect);
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it('gives up after the last try', async () => {
    const connect = jest.fn().mockRejectedValue(new Error('no'));
    await expect(start(connect)).rejects.toThrow('no');
    expect(connect).toHaveBeenCalledTimes(3);
  });
});
