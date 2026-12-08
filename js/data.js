const STATIONS = [
 {id:1,name:"Beach Road Hub",city:"Visakhapatnam",type:"DC fast",kw:60,rate:21,slots:4},
 {id:2,name:"MVP Colony Point",city:"Visakhapatnam",type:"AC",kw:22,rate:15,slots:2},
 {id:3,name:"Benz Circle Station",city:"Vijayawada",type:"DC fast",kw:120,rate:24,slots:6},
 {id:4,name:"Tirupati Bypass",city:"Tirupati",type:"DC fast",kw:50,rate:20,slots:3},
 {id:5,name:"Brodipet Charge Bay",city:"Guntur",type:"AC",kw:11,rate:14,slots:2},
 {id:6,name:"Hitech City Plaza",city:"Hyderabad",type:"DC fast",kw:150,rate:25,slots:8}
];
STATIONS.push(
 {id:7,name:"Kakinada Port Road",city:"Kakinada",type:"AC",kw:22,rate:16,slots:3},
 {id:8,name:"Nellore Highway Stop",city:"Nellore",type:"DC fast",kw:60,rate:22,slots:4});
STATIONS.forEach((s,i)=>{s.owner=i%2?"Owner B":"Owner A";s.open=true;});
try{const x=JSON.parse(localStorage.getItem("vg-stations"));if(x&&x.length)STATIONS.splice(0,STATIONS.length,...x);}catch(e){}
