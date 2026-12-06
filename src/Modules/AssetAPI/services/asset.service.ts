import { db } from '../../../Shared/Database/prisma.js';
import { AppError } from '../../../Shared/Errors/AppError.js';
import type { CreateAssetInput } from '../validation/asset.schema.js';

export async function createAsset(input: CreateAssetInput) {
    return db.transaction(async (tx) => {
        const existingAsset = await tx.orm.public.Asset
            .where({ symbol: input.symbol })
            .first();

        if (existingAsset) {
            throw new AppError(
                `Asset ${input.symbol} already exists`,
                409,
                'ASSET_ALREADY_EXISTS'
            );
        }

        const asset = await tx.orm.public.Asset.create({
            symbol: input.symbol,
            exchange: input.exchange,
            timezone: input.timezone,
        });

        return asset;
    });
}

export async function getAssets() {
    return db.orm.public.Asset
        .orderBy((asset) => asset.symbol.asc())
        .all();
}

export async function getAssetBySymbol(symbol: string) {
    const asset = await db.orm.public.Asset
        .where({ symbol: symbol.toUpperCase() })
        .first();

    if (!asset) {
        throw new AppError(
            `Asset ${symbol} was not found`,
            404,
            'ASSET_NOT_FOUND'
        );
    }

    return asset;
}