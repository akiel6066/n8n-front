/**
 * ==========================================
 * ESTADO DE LA APLICACIÓN
 * ==========================================
 */
const appState = {
    users: [],
    globalHistory: [], 
    batchList: [],     
    activeHuId: null,
    pagination: { currentPage: 1, itemsPerPage: 10 },
    endpoints: {
        getUsers: 'http://localhost:5678/webhook/obtener-usuarios',
        generateManual: 'http://localhost:5678/webhook/generar-con-ia',
        processExcel: 'http://localhost:5678/webhook/procesar-excel',
        sendAzure: 'http://localhost:5678/webhook/enviar-azure'
    }
};

/**
 * ==========================================
 * CONTROLADOR DE INTERFAZ
 * ==========================================
 */
const uiController = {
    init: () => {
        uiController.setupAutocomplete();
        uiController.setupEditorBinding();
    },

    showToast: (message, type = 'info') => {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let icon = type === 'success' ? "<i class='bx bx-check-circle' style='font-size:1.5rem; color:var(--accent-success)'></i>" : "<i class='bx bx-error-circle' style='font-size:1.5rem; color:var(--accent-danger)'></i>";

        toast.innerHTML = `<div class="toast-icon">${icon}</div><div class="toast-content"><h4>${type.charAt(0).toUpperCase() + type.slice(1)}</h4><p>${message}</p></div>`;
        container.appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, 4000);
    },

    setupAutocomplete: () => {
        const input = document.getElementById('manual-user-search');
        const dropdown = document.getElementById('manual-user-dropdown');
        
        input.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = appState.users.filter(u => u.displayName.toLowerCase().includes(term));
            uiController.renderDropdown(filtered);
        });

        input.addEventListener('focus', () => {
            if(appState.users.length > 0) { dropdown.style.display = 'block'; uiController.renderDropdown(appState.users); }
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.autocomplete-wrapper')) dropdown.style.display = 'none';
        });
    },

    renderDropdown: (users) => {
        const dropdown = document.getElementById('manual-user-dropdown');
        dropdown.innerHTML = users.length ? '' : '<div class="autocomplete-item" style="color:var(--text-muted); cursor:default;">Sin coincidencias</div>';
        
        users.forEach(user => {
            const div = document.createElement('div');
            div.className = 'autocomplete-item'; div.textContent = user.displayName;
            div.onclick = () => {
                document.getElementById('manual-user-search').value = user.displayName;
                document.getElementById('manual-user-email').value = user.email;
                if(document.getElementById('ed-assigned')) document.getElementById('ed-assigned').value = user.displayName;
                dropdown.style.display = 'none';
            };
            dropdown.appendChild(div);
        });
        dropdown.style.display = 'block';
    },

    setupEditorBinding: () => {
        document.querySelectorAll('.bind-input').forEach(input => {
            input.addEventListener('input', (e) => {
                if (!appState.activeHuId) return;
                const targetHu = appState.globalHistory.find(h => h.id === appState.activeHuId);
                if (targetHu) {
                    let key = e.target.id.replace('ed-', '');
                    
                    // PARCHE: Si el input es 'acceptance', lo guardamos como 'acceptanceCriteria'
                    if (key === 'acceptance') key = 'acceptanceCriteria'; 
                    
                    targetHu[key] = e.target.value;
                }
            });
        });
    },

    renderEditorForm: () => {
        const editorCard = document.getElementById('editor-card');
        if(!appState.activeHuId) {
            editorCard.style.opacity = '0.5'; editorCard.style.pointerEvents = 'none'; return;
        }

        const hu = appState.globalHistory.find(h => h.id === appState.activeHuId);
        if(hu) {
            editorCard.style.opacity = '1'; editorCard.style.pointerEvents = 'auto';
            const fields = ['title', 'description', 'acceptanceCriteria', 'priority', 'storyPoints', 'areaPath', 'iterationPath', 'tags'];
            fields.forEach(f => {
                
                // PARCHE: Mapeamos el nombre del JSON al ID del HTML
                const mapId = f === 'acceptanceCriteria' ? 'acceptance' : f; 
                
                const el = document.getElementById(`ed-${mapId}`);
                if(el) el.value = hu[f] || "";
            });
            document.getElementById('ed-assigned').value = hu.assignedName || "";
        }
    },

    updateDashboardStats: () => {
        const total = appState.globalHistory.length;
        const sync = appState.globalHistory.filter(h => h.estado === 'Sincronizada').length;
        const pend = total - sync;
        
        document.getElementById('dash-total-hu').innerText = total;
        document.getElementById('dash-sync-hu').innerText = sync;
        document.getElementById('dash-pend-hu').innerText = pend;
    },

    renderDatagrid: () => {
        const tbody = document.getElementById('datagrid-body');
        tbody.innerHTML = '';
        
        const total = appState.batchList.length;
        const start = (appState.pagination.currentPage - 1) * appState.pagination.itemsPerPage;
        const end = Math.min(start + appState.pagination.itemsPerPage, total);
        
        document.getElementById('page-total').innerText = total;
        document.getElementById('page-start').innerText = total > 0 ? start + 1 : 0;
        document.getElementById('page-end').innerText = end;

        const paginatedItems = appState.batchList.slice(start, end);

        paginatedItems.forEach((hu, i) => {
            const tr = document.createElement('tr');
            
            // @format:off
            tr.innerHTML = `
                <td style="color:var(--text-muted); font-weight:500;">${start + i + 1}</td>
                <td style="font-weight:600; color:var(--primary);">${hu.title}</td>
                <td>
                    <input type="text" class="asignado-select" list="global-users-list" 
                        value="${hu.assignedName || ''}" placeholder="Sin asignar" 
                        onchange="appController.actualizarAsignado('${hu.id}', this.value)"
                        onclick="this.select()">
                </td>
                <td><span class="badge ${hu.estado === 'Generada' ? 'badge-info' : 'badge-success'}">${hu.estado}</span></td>
                <td style="text-align:center; display: flex; gap: 6px; flex-wrap: wrap; justify-content: center;">
                    <button class="btn-outline" onclick="uiController.openModal('${hu.id}')" title="Revisar"><i class='bx bx-search'></i></button>
                    <button class="btn-outline" onclick="apiController.regenerateFromBatch('${hu.id}', this)" ${hu.estado === 'Sincronizada' ? 'disabled' : ''} title="Regenerar"><i class='bx bx-refresh'></i></button>
                    <button class="btn-outline" style="color:#0078D4; border-color:#0078D4;" onclick="apiController.sendSingleFromBatch('${hu.id}', this)" ${hu.estado === 'Sincronizada' ? 'disabled' : ''} title="Enviar a Azure"><i class='bx bx-cloud-upload'></i></button>
                </td>
            `;
            // @format:on
            tbody.appendChild(tr);
        });

        uiController.renderPaginationControls(total);
        uiController.updateDashboardStats(); // Update home stats
    },

    renderPaginationControls: (total) => {
        const totalPages = Math.ceil(total / appState.pagination.itemsPerPage);
        const container = document.getElementById('page-controls');
        container.innerHTML = '';

        const btnPrev = document.createElement('button');
        btnPrev.className = 'page-btn';
        btnPrev.innerHTML = "<i class='bx bx-chevron-left'></i>";
        btnPrev.disabled = appState.pagination.currentPage === 1;
        btnPrev.onclick = () => { if(appState.pagination.currentPage > 1) { appState.pagination.currentPage--; uiController.renderDatagrid(); }};
        container.appendChild(btnPrev);

        for(let i = 1; i <= totalPages; i++) {
            const btn = document.createElement('button');
            btn.className = `page-btn ${appState.pagination.currentPage === i ? 'active' : ''}`;
            btn.innerText = i;
            btn.onclick = () => { appState.pagination.currentPage = i; uiController.renderDatagrid(); };
            container.appendChild(btn);
        }

        const btnNext = document.createElement('button');
        btnNext.className = 'page-btn';
        btnNext.innerHTML = "<i class='bx bx-chevron-right'></i>";
        btnNext.disabled = appState.pagination.currentPage === totalPages || totalPages === 0;
        btnNext.onclick = () => { if(appState.pagination.currentPage < totalPages) { appState.pagination.currentPage++; uiController.renderDatagrid(); }};
        container.appendChild(btnNext);
    },

    openModal: (id) => {
        const hu = appState.batchList.find(h => h.id === id);
        if (!hu) return;

        document.getElementById('md-id').value = hu.id;
        document.getElementById('md-assigned').value = hu.assignedName || "";

        const fields = ['title', 'description', 'acceptanceCriteria', 'priority', 'storyPoints', 'areaPath', 'iterationPath', 'tags'];
        fields.forEach(f => {
            const mapId = f === 'acceptanceCriteria' ? 'acceptance' : f; 
            document.getElementById(`md-${mapId}`).value = hu[f] || "";
        });

        document.getElementById('edit-modal').classList.add('active');
    },

    closeModal: () => { document.getElementById('edit-modal').classList.remove('active'); },

    setButtonLoading: (btnId, text) => {
        const btn = document.getElementById(btnId);
        btn.dataset.original = btn.innerHTML;
        btn.innerHTML = `<svg class="spinner" viewBox="0 0 50 50"><circle class="path" cx="25" cy="25" r="20" fill="none" stroke-width="5"></circle></svg> <span>${text}</span>`;
        btn.disabled = true;
    },

    resetButton: (btnId) => {
        const btn = document.getElementById(btnId);
        btn.innerHTML = btn.dataset.original;
        btn.disabled = false;
    }
};

/**
 * ==========================================
 * CONTROLADOR API (CONEXIÓN N8N)
 * ==========================================
 */
const apiController = {
    fetchUsers: async () => {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            
            const response = await fetch(appState.endpoints.getUsers, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (!response.ok) throw new Error('Status no OK');
            
            const data = await response.json();
            appState.users = data.filter(u => !((u.displayName || "").toLowerCase().includes('agent pool') || (u.displayName || "").toLowerCase().includes('svc'))).sort((a, b) => a.displayName.localeCompare(b.displayName));
            
            const datalist = document.getElementById('global-users-list');
            if (datalist) datalist.innerHTML = appState.users.map(u => `<option value="${u.displayName}">`).join('');

            document.getElementById('manual-user-search').placeholder = "Buscar en el directorio Azure...";
        } catch (error) {
            uiController.showToast("Directorio Offline. Escribe el nombre manualmente.", "warning");
        }
    },

    generateManualHU: async () => {
        const email = document.getElementById('manual-user-email').value;
        const name = document.getElementById('manual-user-search').value.trim();
        const prompt = document.getElementById('manual-prompt').value.trim();

        if (!prompt) return uiController.showToast("Se requiere al menos la descripción del requerimiento.", "error");
        uiController.setButtonLoading('btn-generate-manual', 'Procesando IA...');

        try {
            const response = await fetch(appState.endpoints.generateManual, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) });
            if(!response.ok) throw new Error("Error n8n");
            
            const data = await response.json();
            const newHu = {
                id: 'man-' + Date.now().toString(), title: data.title || "HU Generada", description: data.description || "",
                acceptanceCriteria: data.acceptanceCriteria || "", priority: parseInt(data.priority) || 2, storyPoints: parseInt(data.storyPoints) || 3,
                areaPath: "Administración TI\\DevOps-DevSecOps", iterationPath: "Administración TI\\Sprint 219", tags: data.tags || "", assignedEmail: email, assignedName: name, estado: "Generada"
            };

            appState.globalHistory.unshift(newHu);
            appState.activeHuId = newHu.id;
            
            uiController.updateDashboardStats();
            uiController.renderEditorForm();
            uiController.showToast("Historia generada con éxito", "success");
            document.getElementById('manual-prompt').value = "";
        } catch (error) {
            uiController.showToast("Error de conexión IA.", "error");
        } finally { uiController.resetButton('btn-generate-manual'); }
    },

    regenerateFromBatch: async (id, btnElement) => {
        const hu = appState.batchList.find(h => h.id === id);
        if (!hu || hu.estado === "Sincronizada") return;

        const originalText = btnElement.innerHTML;
        btnElement.innerHTML = `<svg class="spinner" viewBox="0 0 50 50" style="width:14px; height:14px;"><circle class="path" cx="25" cy="25" r="20" fill="none" stroke-width="5"></circle></svg>`;
        btnElement.disabled = true;

        try {
            const promptRegenerar = `Reevalúa y mejora la siguiente Historia de Usuario:\nTítulo actual: ${hu.title}\nDescripción actual: ${hu.description}`;
            const response = await fetch(appState.endpoints.generateManual, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: promptRegenerar }) });
            if(!response.ok) throw new Error("Error regenerando");
            
            const data = await response.json();
            Object.assign(hu, {
                title: data.title || hu.title, description: data.description || hu.description, acceptanceCriteria: data.acceptanceCriteria || hu.acceptanceCriteria,
                priority: parseInt(data.priority) || hu.priority, storyPoints: parseInt(data.storyPoints) || hu.storyPoints, areaPath: data.areaPath || hu.areaPath,
                iterationPath: data.iterationPath || hu.iterationPath, tags: data.tags || hu.tags
            });

            const globalItem = appState.globalHistory.find(h => h.id === id);
            if (globalItem) Object.assign(globalItem, hu);

            uiController.showToast(`Historia regenerada con éxito`, "success");
            uiController.renderDatagrid();
        } catch (error) {
            uiController.showToast("Error al regenerar.", "error");
            btnElement.innerHTML = originalText; btnElement.disabled = false;
        }
    },

    processExcelBatch: async () => {
        const fileInput = document.getElementById('excel-file-input');
        const file = fileInput.files[0];
        if (!file) return uiController.showToast("Anexa un archivo .xlsx primero", "error");

        uiController.setButtonLoading('btn-process-excel', 'Analizando Lote...');
        const formData = new FormData(); formData.append('file', file);

        try {
            const response = await fetch(appState.endpoints.processExcel, { method: 'POST', body: formData });
            if(!response.ok) throw new Error("Webhook rechazado");
            
            const data = await response.json();
            const arrayResult = Array.isArray(data) ? data : (data.data || []);

            if (arrayResult.length > 0) {
                appState.batchList = arrayResult.map((item, index) => ({
                    id: 'batch-' + Date.now() + '-' + index, title: item.title || "Item sin procesar", description: item.description || "",
                    acceptanceCriteria: item.acceptanceCriteria || "", priority: parseInt(item.priority) || 2, storyPoints: parseInt(item.storyPoints) || 5,
                    areaPath: item.areaPath || "Plataforma Web", iterationPath: item.iterationPath || "", tags: item.tags || "",
                    assignedEmail: "", assignedName: "", estado: "Generada"
                }));

                appState.globalHistory = [...appState.batchList, ...appState.globalHistory];

                document.getElementById('batch-badge-count').innerText = appState.batchList.length;
                document.getElementById('excel-dashboard').style.display = 'block';
                
                appState.pagination.currentPage = 1;
                uiController.renderDatagrid();
                uiController.showToast(`Lote procesado: ${appState.batchList.length} registros.`, "success");
                fileInput.value = "";
            } else throw new Error("IA no retornó historias válidas.");
        } catch (error) {
            uiController.showToast("Error al procesar Excel", "error");
        } finally { uiController.resetButton('btn-process-excel'); }
    },

    sendSingleToAzure: async () => {
        if (!appState.activeHuId) return;
        const hu = appState.globalHistory.find(h => h.id === appState.activeHuId);
        if(!hu) return;
        uiController.setButtonLoading('btn-send-azure', 'Sincronizando...');
        try {
            const response = await fetch(appState.endpoints.sendAzure, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(hu) });
            if(!response.ok) throw new Error("Error Azure");
            
            hu.estado = "Sincronizada";
            uiController.updateDashboardStats();
            uiController.showToast(`Historia sincronizada con Azure DevOps`, "success");
        } catch (error) { uiController.showToast("Error de sincronización", "error"); } 
        finally { uiController.resetButton('btn-send-azure'); }
    },

    sendSingleFromBatch: async (id, btnElement) => {
        const hu = appState.batchList.find(h => h.id === id);
        if (!hu || hu.estado === "Sincronizada") return;
        const originalText = btnElement.innerHTML;
        btnElement.innerHTML = `<svg class="spinner" viewBox="0 0 50 50" style="width:14px; height:14px;"><circle class="path" cx="25" cy="25" r="20" fill="none" stroke-width="5"></circle></svg>`;
        btnElement.disabled = true;

        try {
            const response = await fetch(appState.endpoints.sendAzure, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(hu) });
            if (!response.ok) throw new Error(`HTTP Error`);
            hu.estado = "Sincronizada";
            
            uiController.showToast(`Historia enviada a Azure DevOps`, "success");
            uiController.renderDatagrid();
        } catch (error) {
            uiController.showToast("Fallo al enviar a Azure.", "error");
            btnElement.innerHTML = originalText; btnElement.disabled = false;
        }
    },

    sendBatchToAzure: async () => {
        const pendientes = appState.batchList.filter(h => h.estado !== "Sincronizada");
        if (pendientes.length === 0) return uiController.showToast("No hay historias pendientes.", "info");

        uiController.setButtonLoading('btn-send-batch', 'Enviando...');
        let exitos = 0;

        try {
            for (let i = 0; i < pendientes.length; i++) {
                const hu = pendientes[i];
                const response = await fetch(appState.endpoints.sendAzure, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(hu) });
                if(response.ok) { hu.estado = "Sincronizada"; exitos++; uiController.renderDatagrid(); }
            }
            if(exitos > 0) uiController.showToast(`Lote completado: ${exitos} inyectadas.`, "success");
        } catch (error) { uiController.showToast("Interrupción de red.", "error"); } 
        finally { uiController.resetButton('btn-send-batch'); }
    }
};

/**
 * ==========================================
 * CONTROLADOR PRINCIPAL
 * ==========================================
 */
const appController = {
    init: () => { uiController.init(); apiController.fetchUsers(); },

    actualizarAsignado: (id, nuevoNombre) => {
        const hu = appState.batchList.find(item => item.id === id);
        if (!hu) return;
        hu.assignedName = nuevoNombre;
        const usuario = appState.users.find(u => u.displayName === nuevoNombre);
        hu.assignedEmail = usuario ? usuario.email : "";
        const globalItem = appState.globalHistory.find(h => h.id === id);
        if (globalItem) { globalItem.assignedName = hu.assignedName; globalItem.assignedEmail = hu.assignedEmail; }
    },

    switchWorkspace: (viewId) => {
        // Ocultar todas las vistas
        document.querySelectorAll('.page-view').forEach(el => el.style.display = 'none');
        // Mostrar la vista seleccionada
        document.getElementById(`view-${viewId}`).style.display = 'block';

        // Actualizar active state en los tabs y sidebar
        document.querySelectorAll('.nav-link, .tab-btn').forEach(el => el.classList.remove('active'));
        
        const sidebarLink = document.querySelector(`.nav-link[data-target="${viewId}"]`);
        if(sidebarLink) sidebarLink.classList.add('active');
        
        const tabBtn = document.querySelector(`.tab-btn[data-target="workspace-${viewId}"]`);
        if(tabBtn) tabBtn.classList.add('active');

        // Actualizar título
        const titles = { 'dashboard': 'Resumen Global', 'manual': 'Generación Manual', 'excel': 'Procesamiento Masivo' };
        document.getElementById('current-view-title').innerText = titles[viewId] || 'Workspace';
    },

    saveModalData: () => {
        const id = document.getElementById('md-id').value;
        const batchItem = appState.batchList.find(h => h.id === id);
        if (batchItem) {
            batchItem.title = document.getElementById('md-title').value;
            batchItem.description = document.getElementById('md-description').value;
            batchItem.acceptanceCriteria = document.getElementById('md-acceptance').value;
            batchItem.priority = document.getElementById('md-priority').value;
            batchItem.storyPoints = document.getElementById('md-storyPoints').value;
            batchItem.areaPath = document.getElementById('md-areaPath').value;
            batchItem.iterationPath = document.getElementById('md-iterationPath').value;
            batchItem.tags = document.getElementById('md-tags').value;
            batchItem.assignedName = document.getElementById('md-assigned').value;
            const user = appState.users.find(u => u.displayName === batchItem.assignedName);
            batchItem.assignedEmail = user ? user.email : "";
        }
        const globalItem = appState.globalHistory.find(h => h.id === id);
        if (globalItem && batchItem) Object.assign(globalItem, batchItem);

        uiController.renderDatagrid(); uiController.closeModal();
        uiController.showToast("Cambios guardados", "success");
    }
};

window.appState = appState;
window.uiController = uiController;
window.apiController = apiController;
window.appController = appController;

appController.init();