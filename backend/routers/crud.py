"""Generic list/create/update/delete routes for simple collections."""
from typing import Callable, List, Optional, Type

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from lib.db import db


def register_crud(
    router: APIRouter,
    path: str,
    coll: str,
    InModel: Type[BaseModel],
    OutModel: Type[BaseModel],
    sort: Optional[tuple] = None,
    prepare: Optional[Callable] = None,  # async (data: dict, existing: dict|None) -> dict
    on_read: Optional[Callable] = None,  # (doc: dict) -> dict
    on_delete: Optional[Callable] = None,  # async (id) -> None
):
    read = on_read or (lambda d: d)

    async def list_items():
        cur = db[coll].find({}, {"_id": 0})
        if sort:
            cur = cur.sort(*sort)
        return [OutModel(**read(d)) for d in await cur.to_list(5000)]

    async def get_item(id: str):
        doc = await db[coll].find_one({"id": id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Registro não encontrado")
        return OutModel(**read(doc))

    async def create_item(body: InModel):  # type: ignore[valid-type]
        data = body.model_dump()
        if prepare:
            data = await prepare(data, None)
        obj = OutModel(**data)
        await db[coll].insert_one(obj.model_dump())
        return OutModel(**read(obj.model_dump()))

    async def update_item(id: str, body: InModel):  # type: ignore[valid-type]
        existing = await db[coll].find_one({"id": id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Registro não encontrado")
        data = body.model_dump()
        if prepare:
            data = await prepare(data, existing)
        merged = OutModel(**{**existing, **data})
        await db[coll].replace_one({"id": id}, merged.model_dump())
        return OutModel(**read(merged.model_dump()))

    async def delete_item(id: str):
        res = await db[coll].delete_one({"id": id})
        if res.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Registro não encontrado")
        if on_delete:
            await on_delete(id)
        return {"ok": True}

    router.add_api_route(f"/{path}", list_items, methods=["GET"], response_model=List[OutModel], name=f"list_{coll}")
    router.add_api_route(f"/{path}/{{id}}", get_item, methods=["GET"], response_model=OutModel, name=f"get_{coll}")
    router.add_api_route(f"/{path}", create_item, methods=["POST"], response_model=OutModel, name=f"create_{coll}")
    router.add_api_route(f"/{path}/{{id}}", update_item, methods=["PUT"], response_model=OutModel, name=f"update_{coll}")
    router.add_api_route(f"/{path}/{{id}}", delete_item, methods=["DELETE"], name=f"delete_{coll}")
