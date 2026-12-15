import os
# 03 — Stand up a seller: identity -> property -> inventory -> confirm you're in the directory.
# Run: pip install railu && python3 03_seller_list_inventory.py
import time
from railu import Railu

client = Railu().connect.onboard(role="seller", invite_code=os.environ["RAILU_INVITE"], email=os.environ["RAILU_INVITE_EMAIL"])  # invite-only during the beta

client.seller.set({"name": "Acme Media", "handle": "acme-" + format(int(time.time()), "x"), "publisher_domain": "acme.example"})
prop = client.property.create({"name": "Acme TV", "property_type": "ctv_app", "bundle": "com.acme.tv"})
client.inventory.create({"name": "CTV Preroll", "format": "video", "floor_cpm": 18, "property_id": prop["property_id"]})

print("directory:", client.seller.directory())
