import os
import re

files_to_fix = [
    "/home/dev/giapha-os/app/api/v1/ai/chat/route.ts",
    "/home/dev/giapha-os/app/api/v1/ai/config/route.ts",
    "/home/dev/giapha-os/app/api/v1/ai/config/test/route.ts",
    "/home/dev/giapha-os/app/api/v1/ai/suggest-relationship/route.ts",
    "/home/dev/giapha-os/app/api/v1/communes/route.ts",
    "/home/dev/giapha-os/app/api/v1/gallery/upload/route.ts",
    "/home/dev/giapha-os/app/api/v1/graves/[graveId]/photos/route.ts",
    "/home/dev/giapha-os/app/api/v1/graves/ocr/route.ts",
    "/home/dev/giapha-os/app/api/v1/ocr/config/route.ts",
    "/home/dev/giapha-os/app/api/v1/persons/[id]/verify/route.ts",
    "/home/dev/giapha-os/app/api/v1/persons/find-duplicates/route.ts",
    "/home/dev/giapha-os/app/api/v1/provinces/route.ts",
    "/home/dev/giapha-os/app/api/v1/settings/route.ts",
]

for filepath in files_to_fix:
    with open(filepath, "r") as f:
        content = f.read()
    
    # Fix unused familyId -> _familyId
    content = content.replace('const familyId = request.headers ?', 'const _familyId = request.headers ?')
    
    # Fix checkError in persons/[id]/verify/route.ts
    content = content.replace('const { error: checkError } = await db', 'const { error: _checkError } = await db')
    
    with open(filepath, "w") as f:
        f.write(content)
