//var list=[];
import uuid from '../uuid'
// import {canvasWidth,canvasHeight} from '../profile'
let Store=require('electron-store');
var store=new Store();
var profile=store.get('config');

let canvasWidth=profile.canvasWidth;
let canvasHeight=profile.canvasHeight;

var mind={
    "theme":'blue',
    "mindData":[],
    "induceData":[],
    "wireFrameData":[],
    "relateLink":[],
    "background":'',
    "relateLinkData":[],
    "calloutData":[],
    'marks':[]
};

var color=['#fda16c','#74bdf7','#71FF5E','orange','#D4D4AA','yellow'];

const importXmind=function(data){
    try {
        if(!data || !data.rootTopic){
            console.warn('importXmind: invalid input, returning default');
            return createEmptyMindData();
        }
        
        mind={
            "theme":'blue',
            "mindData":[],
            "induceData":[],
            "wireFrameData":[],
            "relateLink":[],
           
            "background":'',
            "relateLinkData":[],
            "calloutData":[],
            'marks':[],
        };
          
       // mind.data=[];
        //data.forEach(d=>{
             var mainlist=[];
             transferData(data.rootTopic,null,mainlist,true);
             var root=mainlist[0];
            

             data.rootTopic.children&&data.rootTopic.children.detached&&Array.isArray(data.rootTopic.children.detached)&&data.rootTopic.children.detached.forEach(d=>{
                var list=[]
                transferData(d,root.id,list);
                mainlist=mainlist.concat(list);
            });

            mind.mindData.push(mainlist);
       // });

       data.relationships&&Array.isArray(data.relationships)&&data.relationships.forEach(rl=>{
           var obj={
            startNodeId: rl.end1Id,
            endNodeId: rl.end2Id,
            nodeData:{
                'text':'',
                'nodeType':'relateLink',
                'backgroundColor':'#f06'
            }
           }
           if(rl.title){
               obj.nodeData.text=rl.title;
           }
           mind.relateLinkData.push(obj);
       })

       
        return mind;
    } catch (e) {
        console.error('importXmind error:', e);
        return createEmptyMindData();
    }
};

var task={
    'task-start':'0',
    'task-oct':'10',
    'task-3oct':'30',
    'task-5oct':'50',
    'task-7oct':'70',
    'task-9oct':'90',
    'task-done':'100',
}
function transferData(data,parentId,list,mainFlag){
    if(!data){
        return;
    }
    
    if(data.title){
        var text=data.title.replace(/(\r\n)|(\n)/g,'<br/>');
    }
    else{
        var text='';
    }
    
    var node={
        id:data.id,
        pid:parentId,
        text:text,
      //  percent:data.data.progress<=8?data.data.progress*10:'',
       // priority:data.data.priority,
        //link:data.href,
        remark:'',
        //tag:data.data.resource
        marks:[],
       // resource:data.data.resource,
        isExpand:true,
        image:'',
        imageName:'',
        x:0,
        y:0
    };


    if(!parentId){
        node.layout={};
        node.layout.layoutName="minder2";
        node.layout.direct="right";
        if(mainFlag){
            node.isRoot=true;
            node.main=true;
            node.x=canvasWidth/2;
            node.y=canvasHeight/2;
        }
    }

    if(data.href){
        node.link=data.href;
    }
    
    if(data.notes){
        if(data.notes.plain && data.notes.plain.content){
            node.remark=data.notes.plain.content.replace(/\n/g,"<br>").trim();
        } else if (data.notes.content) {
            node.remark=data.notes.content.replace(/\n/g,"<br>").trim();
        } else if (typeof data.notes === 'string') {
            node.remark=data.notes.replace(/\n/g,"<br>").trim();
        }
    }
    
    if(data.image){
        node.isImageNode=true;
        node.image='';
        if(data.image.src){
            node.imageName=data.image.src.replace('xap:resources/','');
        }
    }

    if(data.labels && Array.isArray(data.labels)){
        node.marks=[];
        data.labels.forEach(lab=>{
            node.marks.push({
                id:uuid(),
                text:lab,
                fill:color[parseInt(Math.random()*color.length)]
            });
        })
    }

    if(data.markers && Array.isArray(data.markers)){
        data.markers.forEach(item=>{
            if(item && item.markerId){
                if(item.markerId.indexOf('priority')>-1){
                   node.priority=item.markerId.split('-')[1];
                }
                if(item.markerId.indexOf('task')>-1){
                    node.percent=task[item.markerId]
                }
            }
        })
    }

    list.push(node);

    data.children&&data.children.attached&&Array.isArray(data.children.attached)&&data.children.attached.forEach(c=>{
        transferData(c,data.id,list);
    });

    //induce
    data.summaries&&Array.isArray(data.summaries)&&data.summaries.forEach(sum=>{
        if(!sum.range) return;
        
        var r=sum.range.substring(1,sum.range.length-1);
        var s=r.split(',')[0];
        var e=r.split(',')[1];
         
        var induceData={
            induceData:{
                nodeId:sum.topicId,
                range:r,
                id:sum.id
            }
        }
        
        if(data.children && data.children.attached && Array.isArray(data.children.attached)){
            data.children.attached.forEach((c,i)=>{
                if(i==s){
                    induceData.induceData.nodeId=c.id
                }
                if(i==e){
                    induceData.induceData.endNodeId=c.id
                }
            });
        }


        var mData=[];
        if(data.children && data.children.summary && Array.isArray(data.children.summary)){
            var sumData=data.children.summary.filter(item=>{
                return item.id==sum.topicId
            })[0];
            
            if(sumData){
                transferData(sumData,null,mData);
                if(mData.length>0){
                    mData[0].nodeType='induce';
                    induceData.mindData=mData;
                    mind.induceData.push(induceData);
                }
            }
        }
    });

    //wireframe
    data.boundaries&&Array.isArray(data.boundaries)&&data.boundaries.forEach(bum=>{
        if(!bum.range) return;
        
        var r=bum.range.substring(1,bum.range.length-1);
        var s=r.split(',')[0];
        var e=r.split(',')[1];

        var wf={
            stroke: "rgb(206, 214, 218)",
            fill: "transparent",
            lineDash:  [6, 2],
            radius:10,
            data:{
                text:'',
                nodeType:'wireFrame'
            }
        };
        if(bum.title){
            wf.data={
                text:bum.title,
                nodeType:'wireFrame'
            }
        }

        if(data.children && data.children.attached && Array.isArray(data.children.attached)){
            data.children.attached.forEach((c,i)=>{
                if(i==s){
                    wf.nodeId=c.id
                }
                if(i==e){
                    wf.endNodeId=c.id
                }
            });
        }
        wf.range=r;
        mind.wireFrameData.push(wf);
    });

    //collout
    data.children&&data.children.callout&&Array.isArray(data.children.callout)&&data.children.callout.forEach(c=>{
        if(!c) return;
        
        var callout={
            nodeId:data.id,
            color:'#f06',
            rootData:{
                text:c.title || '',
                id:c.id
            }
        }
        mind.calloutData.push(callout);
    });
   
  

}

function createEmptyMindData() {
    var rootNode={
        id:uuid(),
        pid:null,
        text:'root',
        isRoot:true,
        main:true,
        x:canvasWidth/2,
        y:canvasHeight/2,
        layout:{
            layoutName:"minder2",
            direct:"right"
        },
        isExpand:true,
        remark:'',
        marks:[],
        image:'',
        imageName:''
    };
    
    return {
        "theme":'blue',
        "mindData":[[rootNode]],
        "induceData":[],
        "wireFrameData":[],
        "relateLink":[],
        "background":'',
        "relateLinkData":[],
        "calloutData":[],
        'marks':[]
    };
}


export default importXmind;
