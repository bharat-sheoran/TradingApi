#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/a41c0dda0df97dbd2a7e16877b3269482a3c0e801dd7cc03aec07d2f0d03bc4b/contract';
import startContract from '../../snapshots/a41c0dda0df97dbd2a7e16877b3269482a3c0e801dd7cc03aec07d2f0d03bc4b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cb0643d05aa9d0f1af05dec0a281f5e4a0728cb8d3821282c24e08136cf509ff/contract';
import endContract from '../../snapshots/cb0643d05aa9d0f1af05dec0a281f5e4a0728cb8d3821282c24e08136cf509ff/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'bars',
        constraint: 'bars_asset_id_session_date_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'trading_sessions',
        constraint: 'trading_sessions_asset_id_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'trading_sessions',
        constraint: 'trading_sessions_pkey',
        kind: 'primaryKey',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'bars',
        index: 'bars_asset_id_session_date_idx_fc9d87d8',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'trading_sessions',
        index: 'trading_sessions_asset_id_idx_0cb19679',
      }),
      this.dropColumn({ schema: 'public', table: 'trading_sessions', column: 'asset_id' }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'trading_sessions',
        column: 'exchange',
        type: 'text',
      }),
      this.addPrimaryKey({
        schema: 'public',
        table: 'trading_sessions',
        constraint: 'trading_sessions_pkey',
        columns: ['exchange', 'session_date'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
