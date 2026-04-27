
import uuid from '../uuid'
let Store=require('electron-store');
var store=new Store();
var profile=store.get('config');

let canvasWidth=profile.canvasWidth;
let canvasHeight=profile.canvasHeight;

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
    var level = 0;
    while (line.charAt(level) === TAB_CHAR) level++;
    return level;
}

function getNode(line) {
    return {
        id: uuid(),
        text: line.replace(new RegExp('^' + TAB_CHAR + '*'), ''),
        children: []
    };
}

/**
* 文本解码
*
* @param {string} local 文本内容
* @param {=boolean} root 自动根节点
* @return {Object} 返回解析后节点
*/
function decode(local, root) {
    var json,
        offset,
        parentMap = {},
        lines = local.split(LINE_ENDING_SPLITER),
        line, level, node;

        function addChild(parent, child) {
            var children = parent.children || (parent.children = []);
            children.push(child);
        }
        if (root) {
            parentMap[0] = json = getNode('root');
            offset = 1;
        } else {
            //parentMap[0] = json = getNode(lines[0]);
            offset = 0;
        }


        for (var i = 0; i < lines.length; i++) {
            line = lines[i];
            if (isEmpty(line)) continue;

            level = getLevel(line) + offset;
            node = getNode(line);

            if (level === 0) {
                if (json) {
                    throw new Error('Invalid local format');
                }
                json = node;
            } else {
                if (!parentMap[level - 1]) {
                    throw new Error('Invalid local format');
                }
                addChild(parentMap[level - 1], node);
            }
            parentMap[level] = node;
        }

        return json;
}

function transferData(data, parentId, list, mainFlag) {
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
        transferData(c, data.id, list);
    });
}

export default function importTxt(txt) {
    var data = decode(txt, true);
    var mindData = {
        "theme": 'blue',
        "mindData": [],
        "induceData": [],
        "wireFrameData": [],
        "relateLink": [],
        "background": '',
        "relateLinkData": [],
        "calloutData": [],
        'marks': [],
    };
    var list = [];
    transferData(data, null, list, true);
    mindData.mindData.push(list);
    return mindData;
}

