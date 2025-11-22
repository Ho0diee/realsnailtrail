
with open('/workspaces/paperio2/js/app-new-gm.js', 'r') as f:
    content = f.read()
    
search_str = "_0x50594f['drawImage'](_0x2b12d9['image']"
index = content.find(search_str)

if index != -1:
    # Print context around the match
    start = index
    # Find the end of the function call
    # It ends with ),_0x50594f... based on the grep result
    # ..._0xdca88d*_0x1061d0),_0x50594f[_p2_0x465c('0x374')]();
    
    # Let's just print a fixed length to be safe
    print(content[start:start+400])
else:
    print("Not found")
