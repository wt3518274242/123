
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

function countLeadingChars(line, char) {
    var count = 0;
    while (count < line.length && line.charAt(count) === char) {
        count++;
    }
    return count;
}

function analyzeIndentation(lines) {
    var tabCount = 0;
    var spaceCount = 0;
    var spaceIndentSizes = [];
    
    lines.forEach(function(line) {
        if (isEmpty(line)) return;
        
        var tabs = countLeadingChars(line, TAB_CHAR);
        if (tabs > 0) {
            tabCount++;
        }
        
        var spaces = 0;
        var i = 0;
        while (i < line.length && (line.charAt(i) === ' ' || line.charAt(i) === TAB_CHAR)) {
            if (line.charAt(i) === ' ') {
                spaces++;
            }
            i++;
        }
        if (spaces > 0) {
            spaceCount++;
            spaceIndentSizes.push(spaces);
        }
    });
    
    if (tabCount > 0 && spaceCount === 0) {
        return { type: 'tab', indentSize: 1 };
    }
    
    if (spaceCount > 0 && tabCount === 0) {
        var indentSize = detectSpaceIndentSize(spaceIndentSizes);
        return { type: 'space', indentSize: indentSize };
    }
    
    return { type: 'mixed', indentSize: 4 };
}

function detectSpaceIndentSize(sizes) {
    if (sizes.length === 0) return 4;
    
    var freq = {};
    sizes.forEach(function(s) {
        if (s > 0) {
            freq[s] = (freq[s] || 0) + 1;
        }
    });
    
    var maxFreq = 0;
    var bestSize = 4;
    for (var size in freq) {
        if (freq[size] > maxFreq) {
            maxFreq = freq[size];
            bestSize = parseInt(size);
        }
    }
    
    if (bestSize <= 0) bestSize = 4;
    if (bestSize > 8) bestSize = 4;
    
    return bestSize;
}

function getLevel(line, indentInfo) {
    var rawTabs = countLeadingChars(line, TAB_CHAR);
    
    var rawSpaces = 0;
    var i = 0;
    while (i < line.length && (line.charAt(i) === ' ' || line.charAt(i) === TAB_CHAR)) {
        if (line.charAt(i) === ' ') {
            rawSpaces++;
        }
        i++;
    }
    
    if (indentInfo.type === 'tab') {
        return rawTabs;
    } else if (indentInfo.type === 'space') {
        return Math.floor(rawSpaces / indentInfo.indentSize);
    } else {
        var totalEquivalent = 0;
        var j = 0;
        while (j < line.length) {
            if (line.charAt(j) === TAB_CHAR) {
                totalEquivalent += indentInfo.indentSize;
            } else if (line.charAt(j) === ' ') {
                totalEquivalent += 1;
            } else {
                break;
            }
            j++;
        }
        return Math.floor(totalEquivalent / indentInfo.indentSize);
    }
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
    
    var indentInfo = analyzeIndentation(lines);
    console.log('Detected indentation:', indentInfo);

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

        var rawLevel = getLevel(line, indentInfo);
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
