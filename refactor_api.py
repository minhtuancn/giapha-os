import os
import re

api_dir = 'app/api/v1'

for root, _, files in os.walk(api_dir):
    for file in files:
        if file.endswith('.ts') or file.endswith('.tsx'):
            path = os.path.join(root, file)
            with open(path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            # Check if it has getDb()
            if 'getDb()' not in content:
                continue

            # Ensure request object exists in GET/POST/PATCH/DELETE
            # We will just inject: const familyId = request.headers.get('x-family-id') || undefined;
            # and replace getDb() with getDb(familyId)
            
            # But wait, request param might be 'req' or 'request'
            # Let's use a simpler regex
            
            new_content = content
            # find all function declarations like `export async function GET(request: NextRequest)`
            # and insert `const familyId = request.headers.get("x-family-id") || undefined;` inside
            
            methods = ['GET', 'POST', 'PATCH', 'DELETE', 'PUT']
            for method in methods:
                pattern = r'(export async function ' + method + r'\s*\(\s*([a-zA-Z0-9_]+)\s*(?:[:,][^)]*)?\)\s*\{)'
                
                def repl(m):
                    req_var = m.group(2)
                    # if req_var doesn't look like request (e.g. empty), fallback to request
                    injection = f'\n  const familyId = {req_var}.headers ? {req_var}.headers.get("x-family-id") || undefined : undefined;'
                    return m.group(1) + injection

                new_content = re.sub(pattern, repl, new_content)
                
            # Replace getDb() with getDb(familyId)
            # But only inside scopes where familyId is defined. Since we defined it at the top of the function,
            # we can just replace getDb() with getDb(familyId) globally in the file (assuming it's only called in those functions)
            new_content = new_content.replace('getDb()', 'getDb(familyId)')
            
            # Fix case where there's no parameter in GET()
            no_param_pattern = r'(export async function [A-Z]+\s*\(\s*\)\s*\{)'
            def repl_no_param(m):
                return m.group(1) + '\n  const familyId = undefined; // TODO: add request param'
            new_content = re.sub(no_param_pattern, repl_no_param, new_content)
            
            with open(path, 'w', encoding='utf-8') as f:
                f.write(new_content)

print("Refactored API routes")
