document.addEventListener('DOMContentLoaded', () => {
    
    // --- Endpoints da API (Baseado nos seus Controllers) ---
    // Ajuste a URL base se o seu frontend não estiver na mesma porta do backend
    const API_BASE_URL = 'http://localhost:8080'; // ❗️ AJUSTE SE NECESSÁRIO
    const API_RESIDUOS = `${API_BASE_URL}/api/residuos`;
    const API_GERADORES = `${API_BASE_URL}/api/geradores`;

    // ❗️ SIMULAÇÃO DE USUÁRIO LOGADO
    // Sua API /api/residuos (POST) provavelmente espera um objeto Gerador.
    // Sem um sistema de login, vamos usar um ID fixo.
    const CURRENT_GERADOR_ID = 1; 

    // --- Seletores do DOM ---
    
    // Registro de Resíduo
    const registerForm = document.getElementById('register-form');
    const wasteType = document.getElementById('waste-type');
    const wasteWeight = document.getElementById('waste-weight');
    const resultContainer = document.getElementById('result-container');
    const co2Result = document.getElementById('co2-result');

    // Dashboard de Resíduos
    const loadWasteBtn = document.getElementById('load-waste-btn');
    const wasteListContainer = document.getElementById('waste-list-container');

    // --- Lógica de Registro de Resíduo (POST /api/residuos) ---
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const tipo = wasteType.value;
        const peso = parseFloat(wasteWeight.value);
        
        // Objeto a ser enviado (AJUSTE CONFORME SEU MODELO 'Residuo')
        const novoResiduo = {
            tipo: tipo,
            peso: peso,
            status: 'PENDENTE', // Status inicial
            // Assumindo que seu modelo 'Residuo' tem um campo 'gerador'
            // que espera um objeto 'Gerador' apenas com o ID.
            gerador: {
                id: CURRENT_GERADOR_ID 
            }
            // Se seu backend esperar apenas o ID, envie:
            // geradorId: CURRENT_GERADOR_ID
        };

        try {
            const response = await fetch(API_RESIDUOS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(novoResiduo)
            });

            if (!response.ok) {
                throw new Error(`Erro ${response.status}: Não foi possível registrar.`);
            }

            const data = await response.json(); // O objeto 'Residuo' salvo

            // Assumindo que seu backend calcula e retorna 'co2Economizado'
            if (data.co2Economizado) {
                co2Result.textContent = data.co2Economizado.toFixed(2);
            } else {
                co2Result.textContent = 'N/D';
            }
            resultContainer.classList.remove('hidden');
            registerForm.reset(); // Limpa o formulário

            // Atualiza a lista de resíduos automaticamente
            loadUserWaste();

        } catch (error) {
            console.error('Erro ao registrar resíduo:', error);
            alert(error.message);
        }
    });

    // --- Lógica de Carregar Resíduos (GET /api/residuos) ---
    loadWasteBtn.addEventListener('click', loadUserWaste);

    async function loadUserWaste() {
        wasteListContainer.innerHTML = '<p>Carregando resíduos...</p>';
        try {
            const response = await fetch(API_RESIDUOS);
            if (!response.ok) {
                throw new Error('Não foi possível carregar os resíduos.');
            }
            const allWaste = await response.json();

            // ❗️ Filtro no Frontend:
            // O ideal seria sua API ter um endpoint: /api/geradores/{id}/residuos
            // Como não temos, pegamos TUDO e filtramos aqui.
            const myWaste = allWaste.filter(r => r.gerador && r.gerador.id === CURRENT_GERADOR_ID);

            renderWasteList(myWaste);

        } catch (error) {
            console.error('Erro ao carregar resíduos:', error);
            wasteListContainer.innerHTML = `<p style="color: red;">${error.message}</p>`;
        }
    }

    // --- Renderizar a lista de resíduos ---
    function renderWasteList(wasteItems) {
        if (wasteItems.length === 0) {
            wasteListContainer.innerHTML = '<p>Você ainda não registrou nenhum resíduo.</p>';
            return;
        }

        wasteListContainer.innerHTML = ''; // Limpa a lista
        wasteItems.forEach(residuo => {
            const itemHtml = `
                <div class="waste-item" data-id="${residuo.id}">
                    <div class="waste-item-details">
                        <h4>${residuo.tipo}</h4>
                        <p>Peso: <strong>${residuo.peso} kg</strong></p>
                        <p>CO2 Economizado: <strong>${residuo.co2Economizado ? residuo.co2Economizado.toFixed(2) : 'N/D'} kg</strong></p>
                        <p>Status: <span class="status status-${(residuo.status || 'pendente').toLowerCase()}">${residuo.status}</span></p>
                    </div>
                    <div class="waste-item-actions">
                        ${residuo.status === 'PENDENTE' ? 
                            `<button class="btn btn-secondary btn-collect" data-id="${residuo.id}">Solicitar Coleta</button>` : 
                            `<button class="btn" disabled>${residuo.status.replace('_', ' ')}</button>`
                        }
                    </div>
                </div>
            `;
            wasteListContainer.insertAdjacentHTML('beforeend', itemHtml);
        });
    }

    // --- Lógica para Solicitar Coleta (PUT /api/residuos/{id}) ---
    // Usando delegação de eventos
    wasteListContainer.addEventListener('click', async (e) => {
        if (!e.target.classList.contains('btn-collect')) {
            return; // Sai se não clicou no botão de coletar
        }

        const button = e.target;
        const id = button.dataset.id;
        
        button.textContent = 'Solicitando...';
        button.disabled = true;

        try {
            // 1. Precisamos do objeto *completo* para fazer o PUT
            // (Seu PUT /api/residuos/{id} espera o objeto todo)
            const res = await fetch(`${API_RESIDUOS}/${id}`);
            if (!res.ok) throw new Error('Não foi possível encontrar o resíduo.');
            
            const residuoParaAtualizar = await res.json();

            // 2. Modifica o status
            residuoParaAtualizar.status = 'COLETA_SOLICITADA';
            
            // 3. Envia o PUT
            const updateResponse = await fetch(`${API_RESIDUOS}/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(residuoParaAtualizar)
            });

            if (!updateResponse.ok) {
                throw new Error('Falha ao solicitar coleta.');
            }

            // 4. Atualiza a lista
            loadUserWaste();

        } catch (error) {
            console.error('Erro ao solicitar coleta:', error);
            alert(error.message);
            button.textContent = 'Solicitar Coleta';
            button.disabled = false;
        }
    });

});