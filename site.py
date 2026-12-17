import xml.etree.ElementTree as E,json
root=E.parse('.private/map.osm')
nodes={n.get('id'):[round((float(n.get('lon'))-100.530)*108160,2),round((13.728-float(n.get('lat')))*110637,2)] for n in root.findall('node')}
data=[]
for w in root.findall('way'):
 t={a.get('k'):a.get('v') for a in w.findall('tag')}
 p=[nodes[a.get('ref')] for a in w.findall('nd')]
 name=t.get('name:en','')
 kind='building' if 'building' in t and p[0]==p[-1] else t.get('highway')
 if not kind or kind in ('steps','footway','path','cycleway','construction'):continue
 h=t.get('height','').split(' ')[0]
 try: height=float(h) if h else float(t.get('building:levels',0))*3.3
 except: height=0
 if kind=='building':p.pop()
 if 'silom' in name.lower() and kind!='building' or 'cp tower' in name.lower():print(name,p[:3])
 data.append([kind,name,height,p])
print(len(data))
json.dump(data,open('site.json','w'),separators=(',',':'))
