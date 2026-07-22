import os

files = [
    "app/api/v1/ai/chat/route.ts",
    "app/api/v1/ai/config/route.ts",
    "app/api/v1/ai/config/test/route.ts",
    "app/api/v1/ai/suggest-relationship/route.ts",
    "app/api/v1/ocr/config/route.ts",
    "app/api/v1/persons/find-duplicates/route.ts"
]

for f in files:
    path = os.path.join("/home/dev/giapha-os", f)
    with open(path, "r") as file:
        content = file.read()
    content = content.replace("const _familyId =", "const familyId =")
    content = content.replace("const _authFamilyId =", "const familyId =")
    # specifically fix the unused one
    content = content.replace("const familyId = undefined; // TODO: add request param", "const _unusedFamilyId = undefined; // TODO: add request param")
    
    with open(path, "w") as file:
        file.write(content)
