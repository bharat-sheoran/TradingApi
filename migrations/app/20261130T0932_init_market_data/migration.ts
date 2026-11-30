#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a41c0dda0df97dbd2a7e16877b3269482a3c0e801dd7cc03aec07d2f0d03bc4b/contract';
import endContract from '../../snapshots/a41c0dda0df97dbd2a7e16877b3269482a3c0e801dd7cc03aec07d2f0d03bc4b/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'assets',
        columns: [
          col('exchange', 'text', {
            notNull: true,
            default: lit('NSE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('symbol', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('timezone', 'text', {
            notNull: true,
            default: lit('Asia/Kolkata'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'atr_values',
        columns: [
          col('asset_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('method', 'character varying(30)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 30 } },
          }),
          col('period', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('tf', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('ts', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('value', 'numeric(14,6)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 6 } },
          }),
        ],
        constraints: [primaryKey(['asset_id', 'tf', 'period', 'method', 'ts'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'bars',
        columns: [
          col('asset_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('buy_volume', 'numeric(20,4)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 20, scale: 4 } },
          }),
          col('c', 'numeric(14,4)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('h', 'numeric(14,4)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('l', 'numeric(14,4)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('o', 'numeric(14,4)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('session_date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('tf', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('ts', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('v', 'int8', { codecRef: { codecId: 'pg/int8@1' } }),
        ],
        constraints: [primaryKey(['asset_id', 'tf', 'ts'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'labels',
        columns: [
          col('created_at', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('id', 'BIGSERIAL', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('spec_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('tf', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('week_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'norm_points',
        columns: [
          col('buy_volume', 'numeric(20,4)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 20, scale: 4 } },
          }),
          col('c', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('h', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('idx', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('l', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('o', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('session_date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('session_no', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('spec_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tf', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('tm', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('ts', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('v', 'int8', { codecRef: { codecId: 'pg/int8@1' } }),
          col('week_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
        ],
        constraints: [primaryKey(['week_id', 'spec_id', 'tf', 'idx'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'norm_specs',
        columns: [
          col('anchor_rule', 'text', {
            notNull: true,
            default: lit('PREV_WEEK_LAST_SESSION_CLOSE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('atr_aggregation', 'text', {
            notNull: true,
            default: lit('AVG_PREVIOUS_WEEK'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('atr_method', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('atr_period', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('atr_tf', 'text', {
            notNull: true,
            default: lit('1D'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('level_multiples', 'numeric[]', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', many: true },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'norm_specs_level_multiples_elem_not_null_799c2bb1',
            sql`array_position("level_multiples", NULL) IS NULL`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'trading_sessions',
        columns: [
          col('asset_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('session_close', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('session_date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('session_open', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('session_type', 'text', {
            notNull: true,
            default: lit('REGULAR'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['asset_id', 'session_date'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'week_features',
        columns: [
          col('close_return', 'numeric(14,8)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('high_session_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('high_ts', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('low_session_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('low_ts', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('max_down', 'numeric(14,8)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('max_up', 'numeric(14,8)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('monday_dir', 'int2', { codecRef: { codecId: 'pg/int2@1' } }),
          col('spec_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tf', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('week_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
        ],
        constraints: [primaryKey(['week_id', 'spec_id', 'tf'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'week_level_events',
        columns: [
          col('direction', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('first_touch_ts', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('last_touch_ts', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('level_multiple', 'numeric(8,4)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 4 } },
          }),
          col('spec_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tf', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('touch_count', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('week_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
        ],
        constraints: [primaryKey(['week_id', 'spec_id', 'tf', 'direction', 'level_multiple'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'week_norm_params',
        columns: [
          col('atr_expected_count', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('atr_observation_count', 'int2', {
            notNull: true,
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('atr_source_week_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('atr_value', 'numeric(14,6)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 6 } },
          }),
          col('prev_high_norm', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('prev_low_norm', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('prev_mid_norm', 'numeric(14,8)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 8 } },
          }),
          col('spec_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('week_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
        ],
        constraints: [primaryKey(['week_id', 'spec_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'weekly_imports',
        columns: [
          col('asset_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('completed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('errors', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('id', 'BIGSERIAL', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('received_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PROCESSING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('timeframe_counts', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('week_from', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'weeks',
        columns: [
          col('anchor_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('anchor_price', 'numeric(14,4)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('asset_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('first_session_date', 'date', {
            notNull: true,
            codecRef: { codecId: 'pg/date-string@1' },
          }),
          col('id', 'BIGSERIAL', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('is_complete', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('is_shortened', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('last_session_date', 'date', {
            notNull: true,
            codecRef: { codecId: 'pg/date-string@1' },
          }),
          col('metadata', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('prev_week_high', 'numeric(14,4)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('prev_week_low', 'numeric(14,4)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('prev_week_midpoint', 'numeric(14,4)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 14, scale: 4 } },
          }),
          col('prior_week_id', 'int8', { codecRef: { codecId: 'pg/int8@1' } }),
          col('trading_days', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('week_from', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('week_to', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'assets',
        constraint: 'assets_symbol_key',
        columns: ['symbol'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'norm_points',
        constraint: 'norm_points_week_id_spec_id_tf_ts_key',
        columns: ['week_id', 'spec_id', 'tf', 'ts'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'norm_specs',
        constraint: 'norm_specs_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'weekly_imports',
        constraint: 'weekly_imports_asset_id_week_from_key',
        columns: ['asset_id', 'week_from'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'weeks',
        constraint: 'weeks_asset_id_week_from_key',
        columns: ['asset_id', 'week_from'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'weeks',
        constraint: 'weeks_asset_id_id_key',
        columns: ['asset_id', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'atr_values',
        index: 'atr_values_asset_id_tf_period_method_idx_c37ca6d7',
        columns: ['asset_id', 'tf', 'period', 'method'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'atr_values',
        index: 'atr_values_asset_id_tf_ts_idx_7d2dedd1',
        columns: ['asset_id', 'tf', 'ts'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'bars',
        index: 'bars_asset_id_idx_0cb19679',
        columns: ['asset_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'bars',
        index: 'bars_asset_id_session_date_idx_fc9d87d8',
        columns: ['asset_id', 'session_date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'bars',
        index: 'bars_asset_id_tf_session_date_ts_idx_2f0f009d',
        columns: ['asset_id', 'tf', 'session_date', 'ts'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'labels',
        index: 'labels_spec_id_idx_485fe2af',
        columns: ['spec_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'labels',
        index: 'labels_week_id_idx_29dcecdb',
        columns: ['week_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'labels',
        index: 'labels_week_id_spec_id_idx_7f64d536',
        columns: ['week_id', 'spec_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'norm_points',
        index: 'norm_points_week_id_spec_id_idx_7f64d536',
        columns: ['week_id', 'spec_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'norm_points',
        index: 'norm_points_week_id_spec_id_tf_tm_idx_11024b87',
        columns: ['week_id', 'spec_id', 'tf', 'tm'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trading_sessions',
        index: 'trading_sessions_asset_id_idx_0cb19679',
        columns: ['asset_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trading_sessions',
        index: 'trading_sessions_session_date_idx_0ee8b10f',
        columns: ['session_date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'week_features',
        index: 'week_features_week_id_spec_id_idx_7f64d536',
        columns: ['week_id', 'spec_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'week_level_events',
        index: 'week_level_events_week_id_spec_id_idx_7f64d536',
        columns: ['week_id', 'spec_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'week_norm_params',
        index: 'week_norm_params_atr_source_week_id_idx_8764015b',
        columns: ['atr_source_week_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'week_norm_params',
        index: 'week_norm_params_spec_id_idx_485fe2af',
        columns: ['spec_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'week_norm_params',
        index: 'week_norm_params_week_id_idx_29dcecdb',
        columns: ['week_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'weekly_imports',
        index: 'weekly_imports_asset_id_idx_0cb19679',
        columns: ['asset_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'weeks',
        index: 'weeks_asset_id_idx_0cb19679',
        columns: ['asset_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'weeks',
        index: 'weeks_asset_id_prior_week_id_idx_ef6234c3',
        columns: ['asset_id', 'prior_week_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'weeks',
        index: 'weeks_asset_id_week_from_week_to_idx_9005a9ab',
        columns: ['asset_id', 'week_from', 'week_to'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'atr_values',
        foreignKey: {
          name: 'atr_values_asset_id_tf_ts_fkey',
          columns: ['asset_id', 'tf', 'ts'],
          references: { schema: 'public', table: 'bars', columns: ['asset_id', 'tf', 'ts'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bars',
        foreignKey: {
          name: 'bars_asset_id_fkey',
          columns: ['asset_id'],
          references: { schema: 'public', table: 'assets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bars',
        foreignKey: {
          name: 'bars_asset_id_session_date_fkey',
          columns: ['asset_id', 'session_date'],
          references: {
            schema: 'public',
            table: 'trading_sessions',
            columns: ['asset_id', 'session_date'],
          },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'labels',
        foreignKey: {
          name: 'labels_week_id_fkey',
          columns: ['week_id'],
          references: { schema: 'public', table: 'weeks', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'labels',
        foreignKey: {
          name: 'labels_spec_id_fkey',
          columns: ['spec_id'],
          references: { schema: 'public', table: 'norm_specs', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'norm_points',
        foreignKey: {
          name: 'norm_points_week_id_spec_id_fkey',
          columns: ['week_id', 'spec_id'],
          references: {
            schema: 'public',
            table: 'week_norm_params',
            columns: ['week_id', 'spec_id'],
          },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'trading_sessions',
        foreignKey: {
          name: 'trading_sessions_asset_id_fkey',
          columns: ['asset_id'],
          references: { schema: 'public', table: 'assets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'week_features',
        foreignKey: {
          name: 'week_features_week_id_spec_id_fkey',
          columns: ['week_id', 'spec_id'],
          references: {
            schema: 'public',
            table: 'week_norm_params',
            columns: ['week_id', 'spec_id'],
          },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'week_level_events',
        foreignKey: {
          name: 'week_level_events_week_id_spec_id_fkey',
          columns: ['week_id', 'spec_id'],
          references: {
            schema: 'public',
            table: 'week_norm_params',
            columns: ['week_id', 'spec_id'],
          },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'week_norm_params',
        foreignKey: {
          name: 'week_norm_params_week_id_fkey',
          columns: ['week_id'],
          references: { schema: 'public', table: 'weeks', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'week_norm_params',
        foreignKey: {
          name: 'week_norm_params_spec_id_fkey',
          columns: ['spec_id'],
          references: { schema: 'public', table: 'norm_specs', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'week_norm_params',
        foreignKey: {
          name: 'week_norm_params_atr_source_week_id_fkey',
          columns: ['atr_source_week_id'],
          references: { schema: 'public', table: 'weeks', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'weekly_imports',
        foreignKey: {
          name: 'weekly_imports_asset_id_fkey',
          columns: ['asset_id'],
          references: { schema: 'public', table: 'assets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'weekly_imports',
        foreignKey: {
          name: 'weekly_imports_asset_id_week_from_fkey',
          columns: ['asset_id', 'week_from'],
          references: { schema: 'public', table: 'weeks', columns: ['asset_id', 'week_from'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'weeks',
        foreignKey: {
          name: 'weeks_asset_id_fkey',
          columns: ['asset_id'],
          references: { schema: 'public', table: 'assets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'weeks',
        foreignKey: {
          name: 'weeks_asset_id_prior_week_id_fkey',
          columns: ['asset_id', 'prior_week_id'],
          references: { schema: 'public', table: 'weeks', columns: ['asset_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
