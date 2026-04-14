let map;
let polyline;
let chart;
let chartPreview = null;
let dadosPerfil = [];
let previewPerfil = [];
let dadosCSV1 = [];
let dadosCSV2 = [];
let dadosCombinados = [];


let alturaEmissora = 0; // metros acima do terreno
let alturaReceptora = 0;
let freqGHz = 10;

let mapRepetidor;
let markerRepetidor;
let linhaMapaRepetidor;
let zonaId;
let linhaAR;
let linhaRB;
let chartPreviewRepetidor;
let dadosPerfilR = [];
let previewRepetidorPerfil = [];
let chartR = null;

let alturaEmissoraR = 0;
let alturaRepetidorR = 0;
let alturaReceptoraR = 0;
let freqGHzR = 10;

const pontosTabela = [];
const passo = 200;
const passoPreview = 1000;
const MAX_BATCH = 100;
const DELAY = 500;

document.addEventListener("DOMContentLoaded", () => {
    initMap();
    atualizarEstadoBotoes();
    atualizarEstadoBotoesR();
});

document.getElementById("csv1").addEventListener("change", () => {
    const file = document.getElementById("csv1").files[0];

    if(!file){
        avisoCSV1.textContent = "Seleciona um ficheiro";
        return;
    }

    if(!file.name.endsWith(".csv")){
        avisoCSV1.textContent = "Ficheiro inválido (.csv)";
    } else {
        avisoCSV1.textContent = "";
    }
});

document.getElementById("csv2").addEventListener("change", () => {
    const file = document.getElementById("csv2").files[0];

    if(!file){
        avisoCSV2.textContent = "Seleciona um ficheiro";
        return;
    }

    if(!file.name.endsWith(".csv")){
        avisoCSV2.textContent = "Ficheiro inválido (.csv)";
    } else {
        avisoCSV2.textContent = "";
    }
});



// Controle do ponto que será definido no clique (A ou B)
let pontoAtual = "A";

// Ícones mapa
const startIcon = L.icon({
    iconUrl: "images/marker-icon-red.png",
    shadowUrl: "images/marker-shadow.png", 
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

const endIcon = L.icon({
    iconUrl: "images/marker-icon-blue.png",
    shadowUrl: "images/marker-shadow.png",
    iconSize: [25,41],
    iconAnchor: [12,41]
});

const repetidorIcon = L.icon({
    iconUrl: "images/marker-icon-orange.png",
    shadowUrl: "images/marker-shadow.png", 
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

// ===========================
// Inicialização do mapa
// ===========================
function initMap() {
    map = L.map('map').setView([38.7169, -9.1391], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        crossOrigin: true
    }).addTo(map);

    map.on('click', onMapClick);

    // Inputs de coordenadas
    ["lat1","lng1","lat2","lng2"].forEach(id => {
        const el = document.getElementById(id);

        el.addEventListener("input", () => {
            const tipo = id.includes("lat") ? "Latitude" : "Longitude";
            validarCampo(el, tipo);

            // validação global (ex: pontos coincidentes)
            const lat1 = parseFloat(document.getElementById("lat1").value);
            const lng1 = parseFloat(document.getElementById("lng1").value);
            const lat2 = parseFloat(document.getElementById("lat2").value);
            const lng2 = parseFloat(document.getElementById("lng2").value);

            if(!isNaN(lat1) && !isNaN(lng1) && !isNaN(lat2) && !isNaN(lng2)){
                if(lat1 === lat2 && lng1 === lng2){
                    avisoLat2.textContent = "Os pontos coincidem";
                } else {
                    // limpa erro de coincidência
                    if(avisoLat2.textContent === "Os pontos coincidem"){
                        avisoLat2.textContent = "";
                    }
                }
            }
            atualizarMarcadoresPorInput();
        });
    });

    dadosPerfil = [];
    previewPerfil = [];
    limparTabela();
    resetProgress();

    if(chart){
        chart.destroy();
        chart = null;
    }

    if(chartPreview){
        chartPreview.destroy();
        chartPreview = null;
    }

    atualizarEstadoBotoes();
}

// ===========================
// Eventos de clique no mapa
// ===========================
function onMapClick(e) {
    const { lat, lng } = e.latlng;

    if (pontoAtual === "A") {
        if (window.markerStart) map.removeLayer(window.markerStart);
        window.markerStart = criarMarker("A", lat, lng);
        atualizarInput("A", lat, lng);
        pontoAtual = "B";
    } else {
        if (window.markerEnd) map.removeLayer(window.markerEnd);
        window.markerEnd = criarMarker("B", lat, lng);
        atualizarInput("B", lat, lng);
        pontoAtual = "A";
    }

    atualizarLinhaSePossivel();
}

// ===========================
// Criar marcador (centralizado)
// ===========================
function criarMarker(tipo, lat, lng) {
    const isStart = tipo === "A";
    const icon = isStart ? startIcon : endIcon;

    const marker = L.marker([lat, lng], { icon: icon }).addTo(map);

    // Click → remove marcador
    marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        map.removeLayer(marker);

        if (isStart) {
            window.markerStart = null;
            atualizarInput("A", "", "");
            pontoAtual = "A";
        } else {
            window.markerEnd = null;
            atualizarInput("B", "", "");
            pontoAtual = "B";
        }

        atualizarLinhaSePossivel();
    });

    return marker;
}

// ===========================
// Atualiza input correspondente
// ===========================
function atualizarInput(tipo, lat, lng) {
    const latInput = document.getElementById(tipo==='A'?'lat1':'lat2');
    const lngInput = document.getElementById(tipo==='A'?'lng1':'lng2');

    latInput.value = lat !== "" ? lat.toFixed(4) : "";
    lngInput.value = lng !== "" ? lng.toFixed(4) : "";

    validarCampo(latInput);
    validarCampo(lngInput);
}

// ===========================
// Atualização de marcadores por input manual
// ===========================
function atualizarMarcadoresPorInput(){
    const lat1 = parseFloat(document.getElementById("lat1").value);
    const lng1 = parseFloat(document.getElementById("lng1").value);
    const lat2 = parseFloat(document.getElementById("lat2").value);
    const lng2 = parseFloat(document.getElementById("lng2").value);

    if(!isNaN(lat1) && !isNaN(lng1)){
        if(window.markerStart) window.markerStart.setLatLng([lat1, lng1]);
        else window.markerStart = criarMarker("A", lat1, lng1);
    }

    if(!isNaN(lat2) && !isNaN(lng2)){
        if(window.markerEnd) window.markerEnd.setLatLng([lat2, lng2]);
        else window.markerEnd = criarMarker("B", lat2, lng2);
    }

    dadosPerfil = [];
    previewPerfil = [];

    // limpar UI
    limparTabela();
    resetProgress();

    // destruir gráficos
    if(chart){
        chart.destroy();
        chart = null;
    }

    if(chartPreview){
        chartPreview.destroy();
        chartPreview = null;
    }

    // atualizar botões
    atualizarEstadoBotoes();
    atualizarLinhaSePossivel();
}

// ===========================
// Atualizar linha no mapa se ambos marcadores existirem
// ===========================
function atualizarLinhaSePossivel() {
    if(!window.markerStart || !window.markerEnd){
        if(polyline){
            map.removeLayer(polyline);
            polyline = null;
        }
        return;
    }
    dadosPerfil = [];
    previewPerfil = [];
    limparTabela();
    resetProgress();

    if(chart){
        chart.destroy();
        chart = null;
    }

    if(chartPreview){
        chartPreview.destroy();
        chartPreview = null;
    }

    atualizarEstadoBotoes();
    atualizarLinha();
    gerarPreview();
}

// ===========================
// Atualizar linha no mapa
// ===========================
function atualizarLinha(){
    if(polyline) map.removeLayer(polyline);

    const latlngs = [window.markerStart.getLatLng(), window.markerEnd.getLatLng()];
    polyline = L.polyline(latlngs).addTo(map);
    map.fitBounds(polyline.getBounds());

    const dist = latlngs[0].distanceTo(latlngs[1])/1000;
    const distText = dist.toFixed(2) + " km";

    document.getElementById("distancia").textContent = distText;
    polyline.bindTooltip(distText, {permanent:true, className:'distTooltip', offset:[0,-10]}).openTooltip();
}

// ===========================
// Resetar tudo
// ===========================
function resetPoints(){
    removerMarcadores();
    limparInputs();
    limparGraficos();
    limparTabela();
    resetProgress();
    previewPerfil = [];
    dadosPerfil = [];
    limparAvisos();
    atualizarEstadoBotoes();
    atualizarEstadoBotoesR();
    limparRepetidor();
    
}

function removerMarcadores(){
    if(window.markerStart) map.removeLayer(window.markerStart);
    if(window.markerEnd) map.removeLayer(window.markerEnd);
    if(polyline) map.removeLayer(polyline);
    window.markerStart = null;
    window.markerEnd = null;
    polyline = null;
    pontoAtual = "A";
}

function limparInputs(){
    ["lat1","lng1","lat2","lng2"].forEach(id => document.getElementById(id).value = "");
    document.getElementById("distancia").textContent = "—";
    document.getElementById("numPontos").textContent = "—";
    document.getElementById("elevMin").textContent = "—";
    document.getElementById("elevMax").textContent = "—";
    document.getElementById("ligacao").textContent = "—";
}

function limparGraficos(){
    if(chartPreview){
        chartPreview.destroy();
        chartPreview = null;
    }
    if(chart){
        chart.destroy();
        chart = null;
    }
    if(chartPreviewRepetidor){
        chartPreviewRepetidor.destroy();
        chartPreviewRepetidor = null;
    }
    if(chartR){
        chartR.destroy();
        chartR = null;
    }
}

function limparTabela(){
    const tabela = document.getElementById("output");
    if(tabela) tabela.innerHTML = "";
}

function resetProgress(){
    document.getElementById("progress").innerText = "0 / 0";
    document.getElementById("progressFill").style.width = "0%";
}

function limparAvisos() {
    // Avisos coordenadas
    avisoLat1.textContent = "";
    avisoLng1.textContent = "";
    avisoLat2.textContent = "";
    avisoLng2.textContent = "";

    // Avisos antena/frequência
    avisoEmissora.textContent = "";
    avisoReceptora.textContent = "";
    avisoFrequencia.textContent = "";
}

// ===========================
// Preview rápido (simplificado)
// ===========================
async function gerarPreview(){

    if(!window.markerStart || !window.markerEnd) return;

    bloquearControlesPreview(true);

    const p1 = window.markerStart.getLatLng();
    const p2 = window.markerEnd.getLatLng();

    const distTotal = p1.distanceTo(p2);
    const samples = Math.max(Math.ceil(distTotal / passoPreview), 5);

    const latitudes = [];
    const longitudes = [];
    const distKm = [];

    for(let i = 0; i <= samples; i++){
        const t = i / samples;

        latitudes.push(p1.lat + (p2.lat - p1.lat) * t);
        longitudes.push(p1.lng + (p2.lng - p1.lng) * t);
        distKm.push((distTotal * t) / 1000);
    }

    let elevs = [];

    try{
        elevs = await getElevations(latitudes, longitudes);
    } catch(e){
        console.error("Erro ao obter elevações:", e);
        elevs = latitudes.map(() => 0);
    }

    previewPerfil = distKm.map((d, i) => ({
        dist: d,
        elev: elevs[i],
        lat: latitudes[i],
        lng: longitudes[i]
    }));

    desenharPreviewGrafico();
}

// ===========================
// Desenhar gráfico preview
// ===========================
function desenharPreviewGrafico(){
    if(!previewPerfil || previewPerfil.length===0) return;

    const elevs = previewPerfil.map(p=>p.elev);
    const labels = previewPerfil.map((_,i)=>i+1);
    const alturaA = elevs[0];
    const alturaB = elevs[elevs.length-1];
    const distancias = labels;
    const los = distancias.map((d,i)=> alturaA + (alturaB-alturaA)*(i/(distancias.length-1)));

    if(chartPreview){
        chartPreview.destroy();
        chartPreview = null;
    }

    const ctx = document.getElementById("chart").getContext("2d");


    chartPreview = new Chart(ctx, {
        type:'bar',
        data:{
            labels: labels,
            datasets:[
                { label:'Elevação do terreno', data:elevs, backgroundColor:'rgba(255,165,0,0.5)', barThickness:6 },
                { type:'line', label:'LOS', data:los, borderColor:'red', borderDash:[6,6], fill:false, pointRadius:0 },
                { type:'line', label:'Antenas', data:[{x:labels[0], y:alturaA},{x:labels[labels.length-1], y:alturaB}], showLine:false, pointRadius:6, pointBackgroundColor:"blue", pointBorderColor:"white", pointBorderWidth:2 }
            ]
        },
        options:{
            plugins:{ legend:{display:false}, tooltip:{enabled:true} },
            scales:{
                x:{title:{display:true,text:'Pontos'}, grid:{display:false}},
                y:{title:{display:true,text:'Elevação (m)'}, grid:{display:false}}
            }
        }
    });
}

// ===========================
// Funções de cálculo de perfil
// ===========================
function calcularPerfil(){
    if(chartPreview){ chartPreview.destroy(); chartPreview=null; }
    previewPerfil = [];
    bloquearControlesPreview(false);

    const lat1 = parseFloat(document.getElementById("lat1").value);
    const lng1 = parseFloat(document.getElementById("lng1").value);
    const lat2 = parseFloat(document.getElementById("lat2").value);
    const lng2 = parseFloat(document.getElementById("lng2").value);

    const valido = validarCoordenadas(lat1, lng1, lat2, lng2);
    if (!valido) return; 

    const p1 = L.latLng(lat1,lng1);
    const p2 = L.latLng(lat2,lng2);

    if(polyline) map.removeLayer(polyline);
    polyline = L.polyline([p1,p2]).addTo(map);
    map.fitBounds(polyline.getBounds());

    if(!window.markerStart) window.markerStart = criarMarker("A", lat1, lng1);
    else window.markerStart.setLatLng(p1);

    if(!window.markerEnd) window.markerEnd = criarMarker("B", lat2, lng2);
    else window.markerEnd.setLatLng(p2);

    gerarPontos(p1,p2);
}

function criarPreviewMap(){
    const map = new Map();

    previewPerfil.forEach(p => {
        const key = keyCoord(p.lat, p.lng);
        map.set(key, p.elev);
    });

    return map;
}

function keyCoord(lat, lng){
    return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

async function gerarPontos(p1, p2){

    dadosPerfil = [];

    const dist = p1.distanceTo(p2);
    const samples = Math.max(Math.ceil(dist / passo), 2);

    const previewMap = criarPreviewMap();

    const pontos = [];

    for(let i = 0; i <= samples; i++){

        const t = i / samples;

        const lat = p1.lat + (p2.lat - p1.lat) * t;
        const lng = p1.lng + (p2.lng - p1.lng) * t;

        const key = keyCoord(lat, lng);

        pontos.push({
            lat,
            lng,
            dist: (dist * t) / 1000,
            elev: previewMap.has(key) ? previewMap.get(key) : null
        });
    }

    const desconhecidos = pontos.filter(p => p.elev === null);

    if(desconhecidos.length > 0){

        const lats = desconhecidos.map(p => p.lat);
        const lngs = desconhecidos.map(p => p.lng);

        const elevs = await getElevations(lats, lngs);

        desconhecidos.forEach((p, i) => {
            p.elev = elevs[i];
        });
    }

    dadosPerfil = pontos;

    preencherTabelaEPintarGrafico();
}

function preencherTabelaEPintarGrafico(){

    const tabela = document.querySelector("#output");
    tabela.innerHTML = "";

    dadosPerfil.forEach((p, i) => {

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${i+1}</td>
            <td>${p.dist.toFixed(2)}</td>
            <td>${p.elev.toFixed(0)}</td>
            <td>${p.lat.toFixed(4)}</td>
            <td>${p.lng.toFixed(4)}</td>
        `;

        tabela.appendChild(tr);
        updateProgress(i+1, dadosPerfil.length);

        pontosTabela.push({
            id: i + 1,
            distancia: p.dist,
            elev: p.elev,
            lat: p.lat,
            lng: p.lng
        });
    });

    atualizarInfoLigacao(
        L.latLng(dadosPerfil[0].lat, dadosPerfil[0].lng),
        L.latLng(dadosPerfil[dadosPerfil.length-1].lat, dadosPerfil[dadosPerfil.length-1].lng),
        dadosPerfil.length - 1
    );

    desenharGrafico();
    atualizarEstadoBotoes();
}

// ===========================
// Desenhar gráfico final com LoS e Fresnel
// ===========================
function desenharGrafico() {
    const n = dadosPerfil.length;
    if (n === 0) return;

    // Elevações e distâncias
    const elev = dadosPerfil.map(p => parseFloat(p.elev.toFixed(2)));
    const distanciasKm = dadosPerfil.map(p => p.dist); 
    const yMin = Math.ceil(Math.min(...elev) - 10);
    const yMax = Math.ceil(Math.max(...elev) + 50);

    const ctx = document.getElementById("chart");
    if (chart) chart.destroy();

    chart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: elev.map((_, i) => i + 1),
            datasets: [{
                data: elev,
                backgroundColor: elev.map(() => '#bfbfbf'),
                barThickness: 6
            }]
        },
        options: {
            plugins: { 
                legend: { display: false }, 
                tooltip: {
                    enabled: true,
                    callbacks: {
                        label: function(context) {
                            const val = context.raw;
                            return 'Elevação do terreno: ' + val.toFixed(2) ;  //
                        }
                    }
                }
            },
            scales: {
                x: { title:{display:true,text:'Pontos'}, grid:{display:false} },
                y: { 
                    type:'linear', min: yMin, max: yMax, 
                    title:{display:true,text:'Elevação (m)'}, grid:{display:false} 
                }
            },
            responsive: true,
            maintainAspectRatio: true,
        },
        plugins:[{
            id:'LoS_Fresnel',
            afterDatasetsDraw: chart => {
                const {ctx, scales:{x, y}} = chart;
                const freq = freqGHz * 1e9; // Hz
                const D = distanciasKm[n-1]*1000;

                const topoEmissora = elev[0] + alturaEmissora;
                const topoReceptora = elev[n-1] + alturaReceptora;

                const yLoS = [];
                const yFresnelSup = [];
                const yFresnelInf = [];

                for(let i=0;i<n;i++){
                    const z = distanciasKm[i]*1000;
                    const r = calcularFresnel(z, D, freq);
                    const los = topoEmissora + (topoReceptora - topoEmissora)*(i/(n-1));
                    yLoS.push(los);
                    yFresnelSup.push(los + r);
                    yFresnelInf.push(los - r);
                }

                // Área Fresnel
                ctx.save();
                ctx.beginPath();
                for(let i=0;i<n;i++){
                    const xPos = x.getPixelForValue(i);
                    const yPos = y.getPixelForValue(yFresnelSup[i]);
                    if(i===0) ctx.moveTo(xPos, yPos);
                    else ctx.lineTo(xPos, yPos);
                }
                for(let i=n-1;i>=0;i--){
                    const xPos = x.getPixelForValue(i);
                    const yPos = y.getPixelForValue(yFresnelInf[i]);
                    ctx.lineTo(xPos, yPos);
                }
                ctx.closePath();
                ctx.fillStyle = 'rgba(0,255,0,0.15)';
                ctx.fill();
                ctx.restore();

                // Limites Fresnel
                ctx.save();
                ctx.strokeStyle = 'green';
                ctx.lineWidth = 1.5;
                // Superior
                ctx.beginPath();
                for(let i=0;i<n;i++){
                    const xPos = x.getPixelForValue(i);
                    const yPos = y.getPixelForValue(yFresnelSup[i]);
                    if(i===0) ctx.moveTo(xPos, yPos);
                    else ctx.lineTo(xPos, yPos);
                }
                ctx.stroke();
                // Inferior
                ctx.beginPath();
                for(let i=0;i<n;i++){
                    const xPos = x.getPixelForValue(i);
                    const yPos = y.getPixelForValue(yFresnelInf[i]);
                    if(i===0) ctx.moveTo(xPos, yPos);
                    else ctx.lineTo(xPos, yPos);
                }
                ctx.stroke();
                ctx.restore();

                // LoS
                ctx.save();
                ctx.strokeStyle = 'green';
                ctx.lineWidth = 2;
                ctx.beginPath();
                for(let i=0;i<n;i++){
                    const xPos = x.getPixelForValue(i);
                    const yPos = y.getPixelForValue(yLoS[i]);
                    if(i===0) ctx.moveTo(xPos, yPos);
                    else ctx.lineTo(xPos, yPos);
                }
                ctx.stroke();
                ctx.restore();

                // Antenas topo
                const pontos = [
                    {index:0,color:'red',altura: alturaEmissora},
                    {index:n-1,color:'blue',altura: alturaReceptora}
                ];
                pontos.forEach(p => {
                    const xPos = x.getPixelForValue(p.index);
                    const yPos = y.getPixelForValue(elev[p.index] + p.altura);
                    ctx.save();
                    ctx.beginPath();
                    ctx.fillStyle = p.color;
                    ctx.arc(xPos, yPos, 6, 0, 2*Math.PI);
                    ctx.fill();
                    ctx.restore();

                    // Altura antena
                    if(p.altura>0){
                        const yBase = y.getPixelForValue(elev[p.index]);
                        const yTop = y.getPixelForValue(elev[p.index] + p.altura);
                        ctx.save();
                        ctx.fillStyle = 'rgba(0,0,255,0.2)';
                        ctx.fillRect(xPos-3, yTop, 6, yBase - yTop);
                        ctx.restore();
                    }
                });
            }
        }]
    });
}

function calcularFresnel(z,D,freqHz){ return Math.sqrt((z*(D-z)/D)*(3e8/freqHz)); }

// ===========================
// Elevation API
// ===========================
async function getElevations(lats, lngs){

    const elevs = [];

    for(let i = 0; i < lats.length; i += MAX_BATCH){

        const batchLats = lats.slice(i, i + MAX_BATCH);
        const batchLngs = lngs.slice(i, i + MAX_BATCH);

        const latStr = batchLats.map(v => v.toFixed(4)).join(",");
        const lngStr = batchLngs.map(v => v.toFixed(4)).join(",");

        const url = `https://api.open-meteo.com/v1/elevation?latitude=${latStr}&longitude=${lngStr}`;

        try {
            const res = await fetch(url);

            if(!res.ok){
                throw new Error("Erro na API de elevação");
            }

            const data = await res.json();

            const batchElev = data.elevation || [];

            // garantir alinhamento
            for(let j = 0; j < batchLats.length; j++){
                elevs.push(batchElev[j] !== undefined ? batchElev[j] : 0);
            }

        } catch (err) {
            console.error("Erro no batch:", err);

            // fallback seguro
            for(let j = 0; j < batchLats.length; j++){
                elevs.push(0);
            }
        }
        await sleep(DELAY)
    }

    return elevs;
}

function sleep(ms){
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ===========================
// Atualiza info de ligação
// ===========================
async function atualizarInfoLigacao(p1,p2,idxMax){
    const loc1 = await obterLocalidade(p1.lat,p1.lng);
    const loc2 = await obterLocalidade(p2.lat,p2.lng);

    document.getElementById("numPontos").textContent = idxMax+1;
    const elevs = dadosPerfil.map(d=>d.elev);
    document.getElementById("elevMin").textContent = Math.min(...elevs).toFixed(2);
    document.getElementById("elevMax").textContent = Math.max(...elevs).toFixed(2);
    document.getElementById("ligacao").textContent = "Ligação entre "+ loc1 +" e "+ loc2;
}


// ===========================
// Download TXT/CSV/PDF
// ===========================
function atualizarEstadoBotoes(){
    const temPerfil = dadosPerfil.length > 0;
    const temPreview = previewPerfil.length > 0;

    document.getElementById("btnDownloadTXT").disabled = !temPerfil;
    document.getElementById("btnDownloadCSV").disabled = !temPerfil;
    document.getElementById("btnRepetidorMapa").disabled = !temPerfil;
    document.getElementById("btnCalcularPerfil").disabled = !temPreview || temPerfil;

}

function downloadTXT(){
    if(dadosPerfil.length === 0) return;
    let txt="";
    dadosPerfil.forEach(p => txt+=p.dist.toFixed(2)+"\t"+p.elev.toFixed(0)+"\n");
    const blob = new Blob([txt]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perfil_feixer.txt";
    a.click();
}

function downloadCSV(){
    if(dadosPerfil.length === 0) return;
    let csv="id,distancia_km,latitude,longitude,elevacao_m\n";
    dadosPerfil.forEach((p,i)=>csv+=(i+1)+","+p.dist.toFixed(2)+","+p.lat+","+p.lng+","+p.elev.toFixed(2)+"\n");
    const blob = new Blob([csv]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perfil_elevacao.csv";
    a.click();
}

// ===========================
// Progress bar
// ===========================
function updateProgress(done,total){
    const pct = Math.floor((done/total)*100);
    document.getElementById("progress").innerText = `${done} / ${total}`;
    document.getElementById("progressFill").style.width = pct+"%";
}

// ===========================
// Bloquear/desbloquear controles preview
// ===========================
function bloquearControlesPreview(status){
    document.getElementById("inputEmissora").disabled = status;
    document.getElementById("inputFreq").disabled = status;
    document.getElementById("inputReceptora").disabled = status;
    document.getElementById("btnCalcularPerfil").disabled =!status;


}

// ===========================
// Validação coordenadas
// ===========================
function validarCoordenadas(lat1, lng1, lat2, lng2){
    if(lat1 === lat2 && lng1 === lng2) return false;
    return true;
}

function validarCampo(input){
    const valor = parseFloat(input.value);
    const tipo = input.id.includes("lat") ? "lat" : "lng";

    let aviso;

    switch(input.id){
        case "lat1": aviso = avisoLat1; break;
        case "lng1": aviso = avisoLng1; break;
        case "lat2": aviso = avisoLat2; break;
        case "lng2": aviso = avisoLng2; break;
    }

    if (isNaN(valor)) {
        aviso.textContent = mensagemInvalida(tipo);
        return false;
    } else {
        aviso.textContent = "";
        return true;
    }
}

// ===========================
// Alterações valores gráfico
// ===========================
inputEmissora.addEventListener("input", () => {
    alturaEmissora = parseInt(inputEmissora.value, 10) || 0;
    if(alturaEmissora > 40){
        alturaEmissora = 40;
        avisoEmissora.textContent = "Altura máxima 40 m";
    } else {
        avisoEmissora.textContent = "";
    }
    if(alturaEmissora < 0) alturaEmissora = 0;
    if (dadosPerfil.length > 0) {
        if (dadosPerfil[0].elevOriginal === undefined) {
            dadosPerfil[0].elevOriginal = parseFloat(dadosPerfil[0].elev); // Garantir que é número
        }
        dadosPerfil[0].elev = dadosPerfil[0].elevOriginal + alturaEmissora;
        chart.update();
    }
});

inputReceptora.addEventListener("input", () => {
    alturaReceptora = parseInt(inputReceptora.value, 10) || 0;
    if(alturaReceptora > 40){
        alturaReceptora = 40;
        avisoReceptora.textContent = "Altura máxima 40 m";
    } else {
        avisoReceptora.textContent = "";
    }

    if(alturaReceptora < 0) alturaReceptora = 0;
    if (dadosPerfil.length > 0) {
        const n = dadosPerfil.length - 1;
        if (dadosPerfil[n].elevOriginal === undefined) {
            dadosPerfil[n].elevOriginal = parseFloat(dadosPerfil[n].elev); // Garantir que é número
        }
        dadosPerfil[n].elev = dadosPerfil[n].elevOriginal + alturaReceptora;
        chart.update();
    }
});

inputFreq.addEventListener("input", () => {
    freqGHz = parseInt(inputFreq.value, 10) || 1;
     if(freqGHz > 20){
        freqGHz = 20;
        avisoFrequencia.textContent = "Frequência máxima 20 Ghz";
    } else {
        avisoFrequencia.textContent = "";
    }
    if(freqGHz < 1) freqGHz = 1;
    // Atualiza o gráfico
    if(dadosPerfil.length > 0){
        chart.update();
    }
});

// ===========================
// Processar CSVs
// ===========================

function mostrarOpcoesRepetidor(){
    document.getElementById("painelRepetidor").style.display = "block";
    document.getElementById("painelBotaoRepetidor").style.display = "none";
}

function selecionarModo(tipo){
    limparInfoRepetidor();

    document.getElementById("painelCSV").style.display = "none";
    document.getElementById("painelMapa").style.display = "none";

    if(tipo === "csv"){
        document.getElementById("painelCSV").style.display = "block";
    } else {
        document.getElementById("painelMapa").style.display = "block";
        setTimeout(() => {
            ativarMapaRepetidor();
        }, 100);
    }
}

function lerCSV(file){
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = function(e){
            const texto = e.target.result.trim();

            const linhas = texto.split("\n");

            if(linhas.length < 2){
                reject("CSV vazio");
                return;
            }

            // detectar separador
            const separador = linhas[0].includes(",") ? "," : "\t";

            const header = linhas[0].split(separador);

            if(header.length < 5){
                reject("Formato inválido");
                return;
            }

            const dados = [];

            for(let i=1;i<linhas.length;i++){
                const cols = linhas[i].split(separador);

                if(cols.length < 5) continue;

                dados.push({
                    id: parseInt(cols[0]),
                    dist: parseFloat(cols[1]),
                    lat: parseFloat(cols[2]),
                    lng: parseFloat(cols[3]),
                    elev: parseFloat(cols[4])
                });
            }

            resolve(dados);
        };

        reader.readAsText(file);
    });
}
function validarRepetidor(d1, d2){
    const ultimo = d1[d1.length - 1];
    const primeiro = d2[0];

    const tol = 0.0001;

    if(
        Math.abs(ultimo.lat - primeiro.lat) > tol ||
        Math.abs(ultimo.lng - primeiro.lng) > tol
    ){
        avisoCSV2.textContent = "Pontos do repetidor não coincidem";
        return false;
    }

    avisoCSV2.textContent = "";
    return true;
}

function validarCSVInputs(){
    const file1 = document.getElementById("csv1").files[0];
    const file2 = document.getElementById("csv2").files[0];

    let valido = true;

    if(!file1){
        avisoCSV1.textContent = "Seleciona um ficheiro";
        valido = false;
    } else {
        avisoCSV1.textContent = "";
    }

    if(!file2){
        avisoCSV2.textContent = "Seleciona um ficheiro";
        valido = false;
    } else {
        avisoCSV2.textContent = "";
    }

    return valido;
}

function combinarPerfis(){
    const offset = dadosCSV1[dadosCSV1.length - 1].dist;
    const parte1 = dadosCSV1;
    const parte2 = dadosCSV2.slice(1).map(p => ({
        ...p,
        dist: p.dist + offset
    }));
    dadosCombinados = [...parte1, ...parte2];
}

async function processarCSV(){

    if(!validarCSVInputs()) return;
    const file1 = document.getElementById("csv1").files[0];
    const file2 = document.getElementById("csv2").files[0];

    try{
        dadosCSV1 = await lerCSV(file1);
        dadosCSV2 = await lerCSV(file2);
        if(dadosCSV1.length === 0 || dadosCSV2.length === 0){
            avisoCSV1.textContent = "CSV inválido";
            return;
        }
        if(!validarRepetidor(dadosCSV1, dadosCSV2)) return;
        combinarPerfis();
        atualizarInfoRepetidor();
        atualizarEstadoDownloadsRepetidor();
    }catch(e){
        avisoCSV1.textContent = "Erro ao ler CSV";
    }
}

function atualizarInfoRepetidor(){

    const distAR = dadosCSV1[dadosCSV1.length - 1].dist;
    const distRB = dadosCSV2[dadosCSV2.length - 1].dist;
    const total = distAR + distRB;

    const rep = dadosCSV1[dadosCSV1.length - 1];

    document.getElementById("distAR").textContent = distAR.toFixed(2) + " km";
    document.getElementById("distRB").textContent = distRB.toFixed(2) + " km";
    document.getElementById("distTotal").textContent = total.toFixed(2) + " km";
    document.getElementById("idR").textContent = rep.id;
    document.getElementById("latR").textContent = rep.lat.toFixed(4);
    document.getElementById("lngR").textContent = rep.lng.toFixed(4);
}

function atualizarEstadoDownloadsRepetidor(){
    const ativo = dadosCombinados.length > 0;

    document.getElementById("btnDownloadTXT2").disabled = !ativo;
    document.getElementById("btnDownloadCSV2").disabled = !ativo;
}

function downloadTXTRepetidor(){
    let txt="";
    dadosCombinados.forEach(p => 
        txt += p.dist.toFixed(2)+"\t"+p.elev.toFixed(0)+"\n"
    );

    const blob = new Blob([txt]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perfil_repetidor.txt";
    a.click();
}

function downloadCSVRepetidor(){
    let csv="id,distancia_km,latitude,longitude,elevacao_m\n";

    dadosCombinados.forEach((p,i)=>{
        csv += (i+1)+","+p.dist.toFixed(2)+","+p.lat+","+p.lng+","+p.elev.toFixed(2)+"\n";
    });

    const blob = new Blob([csv]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perfil_repetidor.csv";
    a.click();
}

// ===========================
// Avisos de erros
// ===========================

function mensagemInvalida(tipo){
    return tipo === "lat" ? "Latitude inválida" : "Longitude inválida";
}

function criarAviso(input){
    const span = document.createElement("span");
    span.style.color = "#d9534f";
    span.style.fontSize = "12px";
    span.style.marginTop = "4px";
    span.style.display = "block";
    input.parentNode.appendChild(span);
    return span;
}

const avisoLat1 = criarAviso(document.getElementById("lat1"));
const avisoLng1 = criarAviso(document.getElementById("lng1"));
const avisoLat2 = criarAviso(document.getElementById("lat2"));
const avisoLng2 = criarAviso(document.getElementById("lng2"));
const avisoCSV1 = criarAviso(document.getElementById("csv1"));
const avisoCSV2 = criarAviso(document.getElementById("csv2"));
const avisoEmissora = criarAviso(inputEmissora);
const avisoReceptora = criarAviso(inputReceptora);
const avisoFrequencia = criarAviso(inputFreq);
const avisoID = criarAviso(document.getElementById("inputId"));
const avisoEmissoraR = criarAviso(inputEmissoraR);
const avisoReceptoraR = criarAviso(inputReceptoraR);
const avisoRepetidor = criarAviso(inputRepetidor);
const avisoAddRepetidor = criarAviso(btnCalcularPerfilR);
const avisoFrequenciaR = criarAviso(inputFreqR);

const hoje = new Date();
document.getElementById("data").textContent = hoje.toLocaleDateString('pt-PT');


// ===========================
// Obter info sobre localidades
// ===========================
async function obterLocalidade(lat,lng){
    try{
        const url=`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`;
        const res=await fetch(url);
        const data=await res.json();

        const addr=data.address;
        return addr.city || addr.town || addr.village || addr.hamlet || "Local desconhecido";
    }catch{
        return "Local desconhecido";
    }
}

// ===========================
// Adição Repetidor
// ===========================

function initMapRepetidor(latA, lngA, latB, lngB) {

    if (mapRepetidor) {
        mapRepetidor.remove();
    }

    const centroLat = (latA + latB) / 2;
    const centroLng = (lngA + lngB) / 2;

    mapRepetidor = L.map('mapRepetidor').setView([centroLat, centroLng], map.getZoom());

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
    }).addTo(mapRepetidor);

    // pontos fixos (A e B)
    L.marker([latA, lngA], { icon: startIcon }).addTo(mapRepetidor).bindPopup("Emissor");
    L.marker([latB, lngB], { icon: endIcon }).addTo(mapRepetidor).bindPopup("Recetor");

    desenharLinha(L.latLng(latA, lngA), L.latLng(latB, lngB));

    // clique para escolher repetidor
    mapRepetidor.on('click', onClickRepetidor);
    const bounds = L.latLngBounds([latA, lngA], [latB, lngB]);
    mapRepetidor.fitBounds(bounds);
}

async function onClickRepetidor(e) {
    resetPreviewRepetidor();
    const { lat, lng } = e.latlng;

    if (markerRepetidor) {
        mapRepetidor.removeLayer(markerRepetidor);
    }

    markerRepetidor = L.marker([lat, lng], { icon: repetidorIcon })
        .addTo(mapRepetidor);

    document.getElementById("lngR").textContent = lng.toFixed(4);

    await atualizarInfoRepetidorMapa(lat, lng);

    const pA = window.markerStart.getLatLng();
    const pB = window.markerEnd.getLatLng();
    const pR = L.latLng(lat, lng);

    await gerarPreviewComRepetidor(pA, pR, pB);
}

function ativarMapaRepetidor() {

    const lat1 = parseFloat(document.getElementById("lat1").value);
    const lng1 = parseFloat(document.getElementById("lng1").value);
    const lat2 = parseFloat(document.getElementById("lat2").value);
    const lng2 = parseFloat(document.getElementById("lng2").value);

    initMapRepetidor(lat1, lng1, lat2, lng2);
}

function desenharLinha(A, B) {

    if (linhaMapaRepetidor) {
        mapRepetidor.removeLayer(linhaMapaRepetidor);
    }

    linhaMapaRepetidor = L.polyline(
        [
            [A.lat, A.lng],
            [B.lat, B.lng]
        ]
    ).addTo(mapRepetidor);
}

function localizarNoMapa(){
    const input = document.getElementById("inputId");
    const id = input.value.trim();
    if(!id){
        avisoID.textContent = "Introduza um ID válido";
        return;
    }

    avisoID.textContent = "";
    const pos = calcularPosicaoPorId(id);
    if(!pos){
        avisoID.textContent = "ID não encontrado";
        return;
    }

    mostrarZonaNoMapa(pos);
}

function mostrarZonaNoMapa(pos){
    if(!pos) return;
    if(zonaId && mapRepetidor.hasLayer(zonaId)){
        mapRepetidor.removeLayer(zonaId);
    }

    zonaId = L.circle(pos, {
        radius: 500, 
        color: 'orange',
        fillColor: 'orange',
        fillOpacity: 0.2
    }).addTo(mapRepetidor);
}

function calcularPosicaoPorId(id){
    const ponto = obterPontoPorId(id);
    if(!ponto) return null;
    return L.latLng(ponto.lat, ponto.lng);
}

function obterPontoPorId(id){
    return pontosTabela.find(p => p.id == id);
}

async function atualizarInfoRepetidorMapa(latR, lngR) {

    const pA = window.markerStart.getLatLng();
    const pB = window.markerEnd.getLatLng();
    const pR = L.latLng(latR, lngR);

    const distAR = pA.distanceTo(pR) / 1000;
    const distRB = pR.distanceTo(pB) / 1000;
    const distTotal = distAR + distRB;

    document.getElementById("distAR").textContent = distAR.toFixed(2) + " km";
    document.getElementById("distRB").textContent = distRB.toFixed(2) + " km";
    document.getElementById("distTotal").textContent = distTotal.toFixed(2) + " km";

    document.getElementById("idR").textContent = "-";

    document.getElementById("lngR").textContent = lngR.toFixed(4);

    desenharLinhasRepetidor(pA, pR, pB);
}

function desenharLinhasRepetidor(pA, pR, pB) {

    // remover antigas
    if (linhaAR) mapRepetidor.removeLayer(linhaAR);
    if (linhaRB) mapRepetidor.removeLayer(linhaRB);

    // linha A - R
    linhaAR = L.polyline(
        [[pA.lat, pA.lng], [pR.lat, pR.lng]],
        { color: 'orange', dashArray: '5,5' }
    ).addTo(mapRepetidor);

    // linha R - B
    linhaRB = L.polyline(
        [[pR.lat, pR.lng], [pB.lat, pB.lng]],
        { color: 'orange', dashArray: '5,5' }
    ).addTo(mapRepetidor);
}

function limparInfoRepetidor(){
    document.getElementById("distAR").textContent = "—";
    document.getElementById("distRB").textContent = "—";
    document.getElementById("distTotal").textContent = "—";
    document.getElementById("idR").textContent = "—";
    document.getElementById("latR").textContent = "—";
    document.getElementById("lngR").textContent = "—";
    if(chartPreviewRepetidor){
        chartPreviewRepetidor.destroy();
        chartPreviewRepetidor = null;
    }
    resetProgressR();
    limparTabelaR();

}

async function criarChartPreviewRepetidor(){

    if(!previewRepetidorPerfil || previewRepetidorPerfil.length === 0) return;

    if(chartR){
            chartR.destroy();
            chartR = null;
        }

    const perfil = previewRepetidorPerfil;

    const elevs = perfil.map(p => p.elev);
    const labels = perfil.map((_, i) => i + 1);

    const indexR = perfil.findIndex(p => p.isRepetidor);

    if(indexR === -1){
        console.error("Repetidor não encontrado");
        return;
    }

    const alturaA = elevs[0];
    const alturaR = elevs[indexR];
    const alturaB = elevs[elevs.length - 1];

    const ctx = document.getElementById("chartPreview").getContext("2d");

    if(chartPreviewRepetidor) chartPreviewRepetidor.destroy();

    chartPreviewRepetidor = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label:'Elevação do terreno',
                    data: elevs,
                    backgroundColor: 'rgba(255,165,0,0.5)',
                    barThickness: 6
                },
                {
                    type: 'line',
                    label:'LOS',
                    data: [
                        { x: labels[0], y: alturaA },
                        { x: labels[indexR], y: alturaR }
                    ],
                    borderColor: 'red',
                    borderDash: [6, 6],
                    fill: false,
                    pointRadius: 0
                },
                {
                    type: 'line',
                    label:'LOS',
                    data: [
                        { x: labels[indexR], y: alturaR },
                        { x: labels[labels.length - 1], y: alturaB }
                    ],
                    borderColor: 'red',
                    borderDash: [6, 6],
                    fill: false,
                    pointRadius: 0
                },
                {
                    type: 'line',
                    label:'Antenas',
                    data: [
                        { x: labels[0], y: alturaA },
                        { x: labels[indexR], y: alturaR },
                        { x: labels[labels.length - 1], y: alturaB }
                    ],
                    showLine: false,
                    pointRadius: 6,
                    pointBackgroundColor: "blue",
                    pointBorderColor: "white",
                    pointBorderWidth: 2
                }
            ]
        },
        options:{
            plugins:{ legend:{display:false}, tooltip:{enabled:true} },
            scales:{
                x:{title:{display:true,text:'Pontos'}, grid:{display:false}},
                y:{title:{display:true,text:'Elevação (m)'}, grid:{display:false}}
            }
        }
    });
    atualizarEstadoBotoesR();
}

async function gerarPreviewComRepetidor(pA, pR, pB) {
    dadosPerfilR = [];
    resetProgressR();
    limparTabelaR();
    atualizarEstadoBotoesR();

    if(chartPreviewRepetidor){
        chartPreviewRepetidor.destroy();
        chartPreviewRepetidor = null;
    }    
    if(chartPreview){
        chartPreview.destroy();
        chartPreview = null;
    }

    bloquearControlesPreviewR(true);

    const segmentoAR = await gerarSegmentoPreview(pA, pR, 0);
    const segmentoRB = await gerarSegmentoPreview(pR, pB, segmentoAR.length);

    const distAR = pA.distanceTo(pR) / 1000;

    // corrigir distâncias do segundo segmento
    const segmentoRBcorrigido = segmentoRB.map(p => ({
        ...p,
        dist: p.dist + distAR
    }));

    segmentoAR[segmentoAR.length - 1].isRepetidor = true;

    const combinado = [
        ...segmentoAR,
        ...segmentoRBcorrigido.slice(1)
    ];

    previewRepetidorPerfil = combinado;

    await criarChartPreviewRepetidor();
    atualizarEstadoBotoesR(); 
}

async function gerarSegmentoPreview(p1, p2) {

    const distTotal = p1.distanceTo(p2);
    const samples = Math.max(Math.ceil(distTotal / passoPreview), 5);

    const lats = [];
    const lngs = [];

    const dados = [];

    for (let i = 0; i <= samples; i++) {
        const t = i / samples;

        lats.push(p1.lat + (p2.lat - p1.lat) * t);
        lngs.push(p1.lng + (p2.lng - p1.lng) * t);
    }

    const elevs = await getElevations(lats, lngs);

    for (let i = 0; i <= samples; i++) {
        const t = i / samples;

        dados.push({
            dist: (distTotal * t) / 1000,
            elev: elevs[i],
            lat: lats[i],
            lng: lngs[i]
        });
    }

    return dados;
}

// ===========================
// Perfil com Repetidor
// ===========================

function calcularPerfilR(){
    resetProgressR();
    

    if(!markerRepetidor){
        avisoAddRepetidor.textContent = "Escolhe primeiro o repetidor no mapa";
        return false;
    }
    bloquearControlesPreviewR(false);
    const pA = window.markerStart.getLatLng();
    const pB = window.markerEnd.getLatLng();
    const pR = markerRepetidor.getLatLng();

    gerarPerfilCompletoRepetidor(pA, pR, pB);
}

async function gerarPerfilCompletoRepetidor(pA, pR, pB){

    resetProgressR();
    dadosPerfilR = [];

    const previewMap = criarPreviewMapRepetidor();

    const segmentoAR = await gerarSegmentoPerfilR(pA, pR, previewMap);
    const segmentoRB = await gerarSegmentoPerfilR(pR, pB, previewMap);

    const offset = segmentoAR[segmentoAR.length - 1].dist;

    const segmentoRBcorrigido = segmentoRB.slice(1).map(p => ({
        ...p,
        dist: p.dist + offset
    }));

    segmentoAR[segmentoAR.length - 1].isRepetidor = true;

    dadosPerfilR = [
        ...segmentoAR,
        ...segmentoRBcorrigido
    ];

    preencherTabelaR();
    desenharGraficoR();
}

function criarPreviewMapRepetidor(){
    const map = new Map();

    previewRepetidorPerfil.forEach(p => {
        const key = keyCoord(p.lat, p.lng);
        map.set(key, p.elev);
    });

    return map;
}

async function gerarSegmentoPerfilR(p1, p2, previewMap){

    const dist = p1.distanceTo(p2);
    const samples = Math.max(Math.ceil(dist / passo), 2);

    const pontos = [];

    for(let i = 0; i <= samples; i++){

        const t = i / samples;

        const lat = p1.lat + (p2.lat - p1.lat) * t;
        const lng = p1.lng + (p2.lng - p1.lng) * t;

        const key = keyCoord(lat, lng);

        pontos.push({
            dist: (dist * t) / 1000,
            lat,
            lng,
            elev: previewMap.has(key) ? previewMap.get(key) : null
        });
    }

    // pontos sem elevação
    const desconhecidos = pontos.filter(p => p.elev === null);

    if(desconhecidos.length > 0){

        const lats = desconhecidos.map(p => p.lat);
        const lngs = desconhecidos.map(p => p.lng);

        const elevs = await getElevations(lats, lngs);

        desconhecidos.forEach((p, i) => {
            p.elev = elevs[i];
        });
    }

    // progress
    pontos.forEach((_, i) => {
        updateProgressR(i+1, samples+1);
    });

    return pontos;
}

function preencherTabelaR(){

    const tabela = document.getElementById("outputR");
    tabela.innerHTML = "";

    dadosPerfilR.forEach((p, i) => {
        const repetidor = p.isRepetidor ? "Sim" : "-";
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${i+1}</td>
            <td>${p.dist.toFixed(2)}</td>
            <td>${p.elev.toFixed(0)}</td>
            <td>${p.lat.toFixed(4)}</td>
            <td>${p.lng.toFixed(4)}</td>
             <td>${repetidor}</td>
        `;

        if(p.isRepetidor){
            tr.style.backgroundColor = "#ffe0b3"; // laranja claro
            tr.style.fontWeight = "bold";
        }

        tabela.appendChild(tr);
    });
}

function desenharGraficoR(){

    if(chartPreviewRepetidor){
        chartPreviewRepetidor.destroy();
        chartPreviewRepetidor = null;
        atualizarEstadoBotoesR();
    }
    
    const n = dadosPerfilR.length;
    if(n === 0) return;

    const elev = dadosPerfilR.map(p => parseFloat(p.elev.toFixed(2)));
    const yMin = Math.ceil(Math.min(...elev) - 10);
    const yMax = Math.ceil(Math.max(...elev) + 50);
    const distKm = dadosPerfilR.map(p => p.dist);

    const indexR = dadosPerfilR.findIndex(p => p.isRepetidor);

    const ctx = document.getElementById("chartPreview");
    if(chartR){
        chartR.destroy();
        chartR = null;
    }

    chartR = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: elev.map((_, i) => i + 1),
            datasets: [{
                data: elev,
                backgroundColor: elev.map(() => '#bfbfbf'),
                barThickness: 6
            }]
        },
        options: {
            plugins: { 
                legend: { display: false }, 
                tooltip: {
                    enabled: true,
                    callbacks: {
                        label: function(context) {
                            const val = context.raw;
                            return 'Elevação do terreno: ' + val.toFixed(2) ;  //
                        }
                    }
                },
            },
            scales: {
                x: { title:{display:true,text:'Pontos'}, grid:{display:false} },
                y: { 
                    type:'linear',
                    min: yMin,
                    max: yMax,
                    title:{display:true,text:'Elevação (m)'},
                    grid:{display:false}
                }
            },
        },
        plugins: [{
            id:'fresnelR',
            afterDatasetsDraw: chart => {
                const n = dadosPerfilR.length;
                const {ctx, scales:{x,y}} = chart;

                const freq = freqGHzR * 1e9;

                const hA = elev[0] + alturaEmissoraR;
                const hR = elev[indexR] + alturaRepetidorR;
                const hB = elev[n-1] + alturaReceptoraR;

                // SEGMENTO A → R
                desenharSegmentoFresnel(ctx,x,y,0,indexR,hA,hR,distKm,freq);

                // SEGMENTO R → B
                desenharSegmentoFresnel(ctx,x,y,indexR,n-1,hR,hB,distKm,freq);

                desenharPonto(ctx, x, y, 0, hA, "red");        // Emissor
                desenharPonto(ctx, x, y, indexR, hR, "orange"); // Repetidor
                desenharPonto(ctx, x, y, n - 1, hB, "blue");    // Receptor

                // pontos
                desenharBandaAntena(ctx, x, y, 0, hA, elev);
                desenharBandaAntena(ctx, x, y, indexR, hR, elev);
                desenharBandaAntena(ctx, x, y, n-1, hB, elev);
            }
        }]
    });
    atualizarEstadoBotoesR();
}

function desenharSegmentoFresnel(ctx, x, y, iStart, iEnd, h1, h2, distKm, freq){

    const D = (distKm[iEnd] - distKm[iStart]) * 1000;

    const yLoS = [];
    const ySup = [];
    const yInf = [];

    for(let i=iStart; i<=iEnd; i++){

        const z = (distKm[i] - distKm[iStart]) * 1000;
        const r = calcularFresnel(z, D, freq);

        const t = (i - iStart) / (iEnd - iStart);
        const los = h1 + (h2 - h1) * t;

        yLoS.push(los);
        ySup.push(los + r);
        yInf.push(los - r);
    }
    ctx.save();
    ctx.beginPath();

    for(let i=0;i<ySup.length;i++){
        const xPos = x.getPixelForValue(iStart + i);
        const yPos = y.getPixelForValue(ySup[i]);
        if(i===0) ctx.moveTo(xPos, yPos);
        else ctx.lineTo(xPos, yPos);
    }

    for(let i=yInf.length-1;i>=0;i--){
        const xPos = x.getPixelForValue(iStart + i);
        const yPos = y.getPixelForValue(yInf[i]);
        ctx.lineTo(xPos, yPos);
    }

    ctx.closePath();
    ctx.fillStyle = 'rgba(0,255,0,0.15)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'green';
    ctx.lineWidth = 1.5;

    // superior
    ctx.beginPath();
    for(let i=0;i<ySup.length;i++){
        const xPos = x.getPixelForValue(iStart + i);
        const yPos = y.getPixelForValue(ySup[i]);
        if(i===0) ctx.moveTo(xPos, yPos);
        else ctx.lineTo(xPos, yPos);
    }
    ctx.stroke();

    // inferior
    ctx.beginPath();
    for(let i=0;i<yInf.length;i++){
        const xPos = x.getPixelForValue(iStart + i);
        const yPos = y.getPixelForValue(yInf[i]);
        if(i===0) ctx.moveTo(xPos, yPos);
        else ctx.lineTo(xPos, yPos);
    }
    ctx.stroke();

    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'green';
    ctx.lineWidth = 2;

    ctx.beginPath();
    for(let i=0;i<yLoS.length;i++){
        const xPos = x.getPixelForValue(iStart + i);
        const yPos = y.getPixelForValue(yLoS[i]);
        if(i===0) ctx.moveTo(xPos, yPos);
        else ctx.lineTo(xPos, yPos);
    }

    ctx.stroke();
    ctx.restore();
}

function desenharPonto(ctx,x,y,index,altura,color){

    const xp = x.getPixelForValue(index);
    const yp = y.getPixelForValue(altura);

    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(xp, yp, 6, 0, 2*Math.PI);
    ctx.fill();
}

function updateProgressR(done, total){
    const pct = Math.floor((done/total)*100);
    document.getElementById("progressR").innerText = `${done} / ${total}`;
    document.getElementById("progressFillR").style.width = pct + "%";
}

function resetProgressR(){
    document.getElementById("progressR").innerText = "0 / 0";
    document.getElementById("progressFillR").style.width = "0%";
}

function limparRepetidor(){

    // esconder painel
    document.getElementById("painelRepetidor").style.display = "none";
    document.getElementById("painelBotaoRepetidor").style.display = "flex";

    // limpar dados
    dadosPerfilR = [];
    previewRepetidorPerfil = [];

    // limpar tabela
    const tabelaR = document.getElementById("outputR");
    if(tabelaR) tabelaR.innerHTML = "";

    // reset progress
    resetProgressR();

    // limpar gráfico
    if(chartR){
        chartR.destroy();
        chartR = null;
    }

    if(chartPreviewRepetidor){
        chartPreviewRepetidor.destroy();
        chartPreviewRepetidor = null;
    }

    // limpar mapa repetidor
    if(mapRepetidor){
        mapRepetidor.remove();
        mapRepetidor = null;
    }

    markerRepetidor = null;
    linhaAR = null;
    linhaRB = null;

    // limpar info painel
    limparInfoRepetidor();
    atualizarEstadoBotoesR();
}

// ===========================
// Alterações valores gráfico Repetidor
// ===========================

inputEmissoraR.addEventListener("input", () => {

    alturaEmissoraR = parseInt(inputEmissoraR.value, 10) || 0;

    if(alturaEmissoraR > 40){
        alturaEmissoraR = 40;
        avisoEmissoraR.textContent = "Altura máxima 40 m";
    } else {
        avisoEmissoraR.textContent = "";
    }

    if(alturaEmissoraR < 0) alturaEmissoraR = 0;

    if(dadosPerfilR.length > 0){
        chartR.update();
    }
});

inputRepetidor.addEventListener("input", () => {

    alturaRepetidorR = parseInt(inputRepetidor.value, 10) || 0;

    if(alturaRepetidorR > 40){
        alturaRepetidorR = 40;
        avisoRepetidor.textContent = "Altura máxima 40 m";
    } else {
        avisoRepetidor.textContent = "";
    }

    if(alturaRepetidorR < 0) alturaRepetidorR = 0;

    if(dadosPerfilR.length > 0){
        chartR.update();
    }
});

inputReceptoraR.addEventListener("input", () => {

    alturaReceptoraR = parseInt(inputReceptoraR.value, 10) || 0;

    if(alturaReceptoraR > 40){
        alturaReceptoraR = 40;
        avisoReceptoraR.textContent = "Altura máxima 40 m";
    } else {
        avisoReceptoraR.textContent = "";
    }

    if(alturaReceptoraR < 0) alturaReceptoraR = 0;

    if(dadosPerfilR.length > 0){
        chartR.update();
    }
});

inputFreqR.addEventListener("input", () => {

    freqGHzR = parseInt(inputFreqR.value, 10) || 1;

    if(freqGHzR > 20){
        freqGHzR = 20;
        avisoFrequenciaR.textContent = "Frequência máxima 20 GHz";
    } else {
        avisoFrequenciaR.textContent = "";
    }

    if(freqGHzR < 1) freqGHzR = 1;

    if(dadosPerfilR.length > 0){
        chartR.update();
    }
});

function atualizarGraficoR(){

    if(!chartR) return;

    chartR.update();

}

function desenharBandaAntena(ctx, x, y, index, altura, elev){

    const xPos = x.getPixelForValue(index);
    const yBase = y.getPixelForValue(elev[index]);
    const yTop = y.getPixelForValue(altura);

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,255,0.2)';
    ctx.fillRect(xPos - 3, yTop, 6, yBase - yTop);
    ctx.restore();
}


// ===========================
// Download TXT/CSV/PDF Repetidor
// ===========================
function atualizarEstadoBotoesR(){
    const temPerfil = dadosPerfilR.length > 0;
    const temPreview = previewRepetidorPerfil.length > 0;

    document.getElementById("btnDownloadTXTR").disabled = !temPerfil;
    document.getElementById("btnDownloadCSVR").disabled = !temPerfil;
    document.getElementById("btnCalcularPerfilR").disabled = !temPreview || temPerfil;
}

function downloadTXTR(){
    if(dadosPerfilR.length === 0) return;
    let txt="";
    dadosPerfilR.forEach(p => txt+=p.dist.toFixed(2)+"\t"+p.elev.toFixed(0)+"\n");
    const blob = new Blob([txt]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perfil_feixer_repetidor.txt";
    a.click();
}

function downloadCSVR(){
    if(dadosPerfilR.length === 0) return;

    let csv="id,distancia_km,latitude,longitude,elevacao_m,repetidor?\n";

    dadosPerfilR.forEach((p,i)=>{
        const repetidor = p.isRepetidor ? "Sim" : "-";
        csv += (i+1)+","+p.dist.toFixed(2)+","+p.lat+","+p.lng+","+p.elev.toFixed(2)+","+repetidor+"\n";
    });

    const blob = new Blob([csv]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perfil_elevacao_repetidor.csv";
    a.click();
}

// ===========================
// Bloquear/desbloquear controles preview
// ===========================
function bloquearControlesPreviewR(status){
    document.getElementById("inputEmissoraR").disabled = status;
    document.getElementById("inputFreqR").disabled = status;
    document.getElementById("inputReceptoraR").disabled = status;
    document.getElementById("inputRepetidor").disabled = status;
    document.getElementById("btnCalcularPerfilR").disabled =!status;

}

function resetPreviewRepetidor(){
    previewRepetidorPerfil = [];

    if(chartPreviewRepetidor){
        chartPreviewRepetidor.destroy();
        chartPreviewRepetidor = null;
    }

    atualizarEstadoBotoesR();
    limparTabelaR();
    resetProgressR();
}

function limparTabelaR(){
    const tabela = document.getElementById("outputR");
    if(tabela) tabela.innerHTML = "";
}

