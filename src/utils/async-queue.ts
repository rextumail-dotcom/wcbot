type Task = () => Promise<void>;

const queues = new Map<string, Promise<void>>();

export function enqueue(key: string, task: Task): Promise<void> {
  const prev = queues.get(key) ?? Promise.resolve();

  const next = prev
    .then(() => task())
    .catch(() => {})
    .finally(() => {
      if (queues.get(key) === next) {
        queues.delete(key);
      }
    });

  queues.set(key, next);
  return next;
}

export function getQueueSize(): number {
  return queues.size;
}
