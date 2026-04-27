
import uuid from '../uuid'

let Store = require('electron-store');
var store = new Store();
var profile = store.get('config');

let canvasWidth = profile.canvasWidth;
let canvasHeight = profile.canvasHeight;

var LINE_ENDING = '\r',
LINE_ENDING_SPLITER = /\r\n|\r|\n/,
TAB_CHAR = '\t';

function repeat(s, n) {
    var result = '';
    while (n--) result += s;
    return result;
}

function encode(json, level) {
    var local = '';
    level = level || 0;
    local += repeat(TAB_CHAR, level);
    local += json.data.text + LINE_ENDING;
    if (json.children) {
        json.children.forEach(function(child) {
            local += encode(child, level + 1);
        });
    }
    return local;
}

function isEmpty(line) {
   return !/\S/.test(line);
}

function getLevel(line) {
    var spaceCount = 0;
    while (spaceCount < line.length && (line.charAt(spaceCount) === ' ' || line.charAt(spaceCount) === TAB_CHAR)) {
        if (line.charAt(spaceCount) === TAB_CHAR) {
            spaceCount++;
        } else {
            spaceCount++;
        }
    }
    return spaceCount;
}

function getNode(line) {
    return {
        id: uuid(),
        text: line.trim()
    };
}

function getParentLevel(level, parentMap) {
    for (var l = level - 1; l >= 0; l--) {
        if (parentMap[l] !== undefined) {
            return l;
        }
    }
    return 0;
}

function transformDataToFlatList(data, parentId, list, mainFlag) {
    var node = {
        id: data.id,
        pid: parentId,
        text: data.text,
        remark: '',
        marks: [],
        isExpand: true,
        image: '',
        imageName: ''
    };

    if (!parentId) {
        node.layout = {};
        node.layout.layoutName = "minder";
        node.layout.direct = "";
        if (mainFlag) {
            node.isRoot = true;
            node.main = true;
            node.x = canvasWidth / 2;
            node.y = canvasHeight / 2;
        }
    }

    list.push(node);

    data.children && data.children.forEach(c => {
        transformDataToFlatList(c, data.id, list);
    });
}

function decode(local, root) {
    var json,
        offset,
        parentMap = {},
        lines = local.split(LINE_ENDING_SPLITER),
        line, level, node, prevLevel = -1;

        function addChild(parent, child) {
            var children = parent.children || (parent.children = []);
            children.push(child);
        }

        if (root) {
            parentMap[0] = json = getNode('root');
            json.children = [];
            offset = 1;
        } else {
            offset = 0;
        }

        for (var i = 0; i < lines.length; i++) {
            line = lines[i];
            if (isEmpty(line)) continue;

            var rawLevel = getLevel(line);
            level = rawLevel + offset;
            
            node = getNode(line);
            node.children = [];

            if (level === 0) {
                if (!root) {
                    if (json) {
                        addChild(parentMap[getParentLevel(0, parentMap)], node);
                    } else {
                        json = node;
                        parentMap[0] = node;
                    }
                } else {
                    addChild(parentMap[0], node);
                    parentMap[level] = node;
                }
            } else {
                var parentLevel = getParentLevel(level, parentMap);
                if (parentMap[parentLevel]) {
                    addChild(parentMap[parentLevel], node);
                    parentMap[level] = node;
                } else if (root && parentMap[0]) {
                    addChild(parentMap[0], node);
                    parentMap[level] = node;
                }
            }
            
            prevLevel = level;
        }

        return json;
}

export default function importTxt(txt){
    try {
        if (!txt || typeof txt !== 'string') {
            console.warn('importTxt: invalid input, returning default empty mindData');
            return createEmptyMindData();
        }

        var treeData = decode(txt, true);
        
        if (!treeData) {
            console.warn('importTxt: decode returned null/undefined, returning default empty mindData');
            return createEmptyMindData();
        }

        var list = [];
        transformDataToFlatList(treeData, null, list, true);
        
        var mindData = {
            "theme": 'blue',
            "mindData": [list],
            "induceData": [],
            "wireFrameData": [],
            "relateLink": [],
            "background": '',
            "relateLinkData": [],
            "calloutData": [],
            'marks': [],
        };
        
        console.log('importTxt success:', mindData);
        return mindData;
    } catch (e) {
        console.error('importTxt error:', e);
        return createEmptyMindData();
    }
}

function createEmptyMindData() {
    var rootNode = {
        id: uuid(),
        pid: null,
        text: 'root',
        isRoot: true,
        main: true,
        x: canvasWidth / 2,
        y: canvasHeight / 2,
        layout: {
            layoutName: "minder",
            direct: ""
        },
        isExpand: true,
        remark: '',
        marks: [],
        image: '',
        imageName: ''
    };
    
    return {
        "theme": 'blue',
        "mindData": [[rootNode]],
        "induceData": [],
        "wireFrameData": [],
        "relateLink": [],
        "background": '',
        "relateLinkData": [],
        "calloutData": [],
        'marks': [],
    };
}
