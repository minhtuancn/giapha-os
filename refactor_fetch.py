import os
import re

dirs = ['components', 'app']

for scan_dir in dirs:
    for root, _, files in os.walk(scan_dir):
        # Skip api directory since it's backend
        if 'api' in root.split(os.sep):
            continue
            
        for file in files:
            if file.endswith('.ts') or file.endswith('.tsx'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Check if it has fetch( but not already customFetch
                # We need to be careful with word boundaries
                if not re.search(r'\bfetch\(', content):
                    continue
                
                # Replace fetch( with customFetch(
                new_content = re.sub(r'\bfetch\(', 'customFetch(', content)
                
                # Add import if missing
                if 'customFetch' in new_content and 'from "@/utils/api/fetch"' not in new_content and "from '@/utils/api/fetch'" not in new_content:
                    import_stmt = 'import { customFetch } from "@/utils/api/fetch";\n'
                    
                    # Insert after the last import, or at the top
                    imports = list(re.finditer(r'^import .*$', new_content, re.MULTILINE))
                    if imports:
                        last_import = imports[-1]
                        insert_pos = last_import.end() + 1
                        new_content = new_content[:insert_pos] + import_stmt + new_content[insert_pos:]
                    else:
                        # Find "use client" if exists
                        if new_content.startswith('"use client"') or new_content.startswith("'use client'"):
                            lines = new_content.split('\n')
                            lines.insert(1, import_stmt)
                            new_content = '\n'.join(lines)
                        else:
                            new_content = import_stmt + new_content
                
                with open(path, 'w', encoding='utf-8') as f:
                    f.write(new_content)

print("Refactored fetch calls")
