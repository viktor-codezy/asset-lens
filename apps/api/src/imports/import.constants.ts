export const HISTORY_LIMIT = 50;

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Postgres allows 65,535 parameters per statement, so large inserts go in pieces. */
export const INSERT_CHUNK_SIZE = 1000;
