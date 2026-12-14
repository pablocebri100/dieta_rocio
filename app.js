document.addEventListener('DOMContentLoaded', () => {
    const headerPrincipal = document.getElementById('header-principal');
    const btnMenuHamburguesa = document.getElementById('btn-menu-hamburguesa');
    const btnVolverMovil = document.getElementById('btn-volver-movil');
    const menuDesplegableHeader = document.getElementById('menu-desplegable-header');

    const contenedorMenu = document.getElementById('contenedor-menu');
    const filtroDias = document.getElementById('filtro-dias');
    const selectorOrden = document.getElementById('selectorOrden');
    const buscadorMenu = document.getElementById('buscador-menu');
    const contenedorBuscadorMenu = document.getElementById('contenedor-buscador-menu');

    const btnToggleConfig = document.getElementById('btn-toggle-config');
    const panelConfig = document.getElementById('panel-config');
    const listaRecetasConfig = document.getElementById('lista-recetas-config');
    const buscadorConfig = document.getElementById('buscador-config');
    const btnNuevaReceta = document.getElementById('btn-nueva-receta');
    const btnVincularArchivo = document.getElementById('btn-vincular-archivo');
    const btnDescargarJson = document.getElementById('btn-descargar-json');
    const estadoGuardado = document.getElementById('estado-guardado');

    let datosMenu = [];
    let modoConfiguracion = false;
    let fileHandle = null;
    let temporizadorGuardado = null;

    const ordenDias = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"];
    const etiquetasDiasCortas = {
        "LUNES": "Lun",
        "MARTES": "Mar",
        "MIERCOLES": "Mié",
        "JUEVES": "Jue",
        "VIERNES": "Vie",
        "SABADO": "Sáb",
        "DOMINGO": "Dom"
    };

    const seccionesVisibles = [
        { titulo: "DESAYUNO Y ALMUERZO", tipos: ["DESAYUNO", "ALMUERZO"], plegable: true },
        { titulo: "COMIDA", tipos: ["COMIDA"] },
        { titulo: "MERIENDA", tipos: ["MERIENDA"] },
        { titulo: "CENA", tipos: ["CENA"] }
    ];

    function normalizarTexto(texto) {
        return String(texto || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    }

    // --- CONTROL DEL MENÚ HAMBURGUESA EN MÓVIL ---
    function setMenuMovilAbierto(abierto) {
        if (!menuDesplegableHeader || !btnMenuHamburguesa) return;
        menuDesplegableHeader.classList.toggle('abierto', abierto);
        btnMenuHamburguesa.classList.toggle('activo', abierto);
        btnMenuHamburguesa.textContent = abierto ? '✕' : '☰';
        btnMenuHamburguesa.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    }

    if (btnMenuHamburguesa) {
        btnMenuHamburguesa.addEventListener('click', () => {
            const estaAbierto = menuDesplegableHeader.classList.contains('abierto');
            setMenuMovilAbierto(!estaAbierto);
        });
    }

    if (btnVolverMovil && btnToggleConfig) {
        btnVolverMovil.addEventListener('click', () => {
            btnToggleConfig.click();
        });
    }

    // Cerrar el menú hamburguesa si se toca fuera de la cabecera
    document.addEventListener('click', (e) => {
        if (headerPrincipal && !headerPrincipal.contains(e.target)) {
            setMenuMovilAbierto(false);
        }
    });

    if (btnVincularArchivo && 'showOpenFilePicker' in window) {
        btnVincularArchivo.classList.remove('oculto');
    }

    fetch('menu.json?t=' + Date.now())
        .then(response => {
            if (!response.ok) throw new Error("No se pudo cargar el JSON");
            return response.json();
        })
        .then(data => {
            datosMenu = data;
            renderizarMenu();
        })
        .catch(error => {
            console.error('Error:', error);
            contenedorMenu.innerHTML = `<p style="text-align:center; padding: 2rem;">Error al cargar el menú. Asegúrate de tener <code>python server.py</code> activo.</p>`;
        });

    // Buscador global entre todas las recetas del JSON
    if (buscadorMenu) {
        buscadorMenu.addEventListener('input', renderizarMenu);
        buscadorMenu.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                buscadorMenu.blur();
                setMenuMovilAbierto(false);
            }
        });
    }

    filtroDias.addEventListener('change', () => {
        setMenuMovilAbierto(false);

        if (buscadorMenu && buscadorMenu.value.trim() !== '') {
            buscadorMenu.value = '';
            renderizarMenu();
        }

        const criterioOrden = selectorOrden ? selectorOrden.value : 'defecto';
        if (criterioOrden !== 'defecto') {
            renderizarMenu();
            return;
        }

        const diaSeleccionado = filtroDias.value;
        if (diaSeleccionado === 'TODOS') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        const tarjetaDia = document.getElementById(`dia-${diaSeleccionado}`);
        if (tarjetaDia) {
            tarjetaDia.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    if (selectorOrden) {
        selectorOrden.addEventListener('change', () => {
            setMenuMovilAbierto(false);
            renderizarMenu();
        });
    }

    function guardarDirectoEnJson() {
        if (estadoGuardado) {
            estadoGuardado.textContent = '⏳ Guardando en menu.json...';
            estadoGuardado.classList.remove('aviso');
        }

        clearTimeout(temporizadorGuardado);
        temporizadorGuardado = setTimeout(async () => {
            const ordenado = [...datosMenu].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
            const contenidoJson = JSON.stringify(ordenado, null, 4);

            if (fileHandle) {
                try {
                    const writable = await fileHandle.createWritable();
                    await writable.write(contenidoJson);
                    await writable.close();
                    if (estadoGuardado) estadoGuardado.textContent = '✅ Guardado directo en tu archivo menu.json';
                    return;
                } catch (err) {
                    console.error('Error escribiendo en fileHandle:', err);
                }
            }

            try {
                const res = await fetch('/guardar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: contenidoJson
                });
                if (!res.ok) throw new Error('Servidor sin ruta /guardar');
                if (estadoGuardado) estadoGuardado.textContent = '✅ Guardado automáticamente en menu.json';
            } catch (err) {
                if (estadoGuardado) {
                    estadoGuardado.textContent = '⚠️ No se detectó server.py. Usa "Vincular menu.json" o "Descargar copia".';
                    estadoGuardado.classList.add('aviso');
                }
            }
        }, 300);
    }

    if (btnVincularArchivo) {
        btnVincularArchivo.addEventListener('click', async () => {
            try {
                const [handle] = await window.showOpenFilePicker({
                    types: [{ description: 'Archivo JSON', accept: { 'application/json': ['.json'] } }]
                });
                fileHandle = handle;
                btnVincularArchivo.textContent = '✅ Archivo vinculado';
                guardarDirectoEnJson();
            } catch (e) {}
        });
    }

    if (btnToggleConfig && panelConfig) {
        btnToggleConfig.addEventListener('click', () => {
            modoConfiguracion = !modoConfiguracion;
            setMenuMovilAbierto(false);

            if (modoConfiguracion) {
                contenedorMenu.style.display = 'none';
                filtroDias.style.display = 'none';
                if (selectorOrden) selectorOrden.style.display = 'none';
                if (contenedorBuscadorMenu) contenedorBuscadorMenu.style.display = 'none';
                if (btnMenuHamburguesa) btnMenuHamburguesa.classList.add('oculto');
                if (btnVolverMovil) btnVolverMovil.classList.remove('oculto');

                panelConfig.classList.remove('oculto');
                panelConfig.style.display = 'block';
                btnToggleConfig.textContent = '← Volver al Menú';
                btnToggleConfig.classList.add('activo');
                renderizarPanelConfiguracion();
            } else {
                panelConfig.classList.add('oculto');
                panelConfig.style.display = 'none';
                contenedorMenu.style.display = '';
                filtroDias.style.display = '';
                if (selectorOrden) selectorOrden.style.display = '';
                if (contenedorBuscadorMenu) contenedorBuscadorMenu.style.display = '';
                if (btnMenuHamburguesa) btnMenuHamburguesa.classList.remove('oculto');
                if (btnVolverMovil) btnVolverMovil.classList.add('oculto');

                btnToggleConfig.textContent = '⚙️ Configurar';
                btnToggleConfig.classList.remove('activo');
                renderizarMenu();
            }
        });
    }

    function abrirModalReceta(plato) {
        const modalPrevio = document.getElementById('modal-receta');
        if (modalPrevio) modalPrevio.remove();

        const overlay = document.createElement('div');
        overlay.id = 'modal-receta';
        overlay.style.position = 'fixed';
        overlay.style.top = '0';
        overlay.style.left = '0';
        overlay.style.width = '100vw';
        overlay.style.height = '100vh';
        overlay.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
        overlay.style.zIndex = '9999';
        overlay.style.display = 'flex';
        overlay.style.justifyContent = 'center';
        overlay.style.alignItems = 'center';
        overlay.style.backdropFilter = 'blur(4px)';

        const btnCerrar = document.createElement('div');
        btnCerrar.innerHTML = '&times;';
        btnCerrar.style.position = 'absolute';
        btnCerrar.style.top = '20px';
        btnCerrar.style.right = '30px';
        btnCerrar.style.color = '#fff';
        btnCerrar.style.fontSize = '50px';
        btnCerrar.style.fontWeight = 'bold';
        btnCerrar.style.cursor = 'pointer';
        btnCerrar.style.zIndex = '10000';
        btnCerrar.style.lineHeight = '1';

        const contenedorInterno = document.createElement('div');
        contenedorInterno.style.backgroundColor = '#fff';
        contenedorInterno.style.borderRadius = '12px';
        contenedorInterno.style.padding = '20px';
        contenedorInterno.style.maxWidth = '90%';
        contenedorInterno.style.width = '500px';
        contenedorInterno.style.maxHeight = '90vh';
        contenedorInterno.style.overflowY = 'auto';
        contenedorInterno.style.boxShadow = '0 10px 30px rgba(0,0,0,0.5)';

        const tarjeta = crearTarjetaPlato(plato, true, true);

        const botonesModal = tarjeta.querySelectorAll('button');
        botonesModal.forEach(btn => {
            if (btn.textContent.includes('Similar')) {
                btn.nextElementSibling?.remove();
                btn.remove();
            }
        });

        contenedorInterno.appendChild(tarjeta);
        overlay.appendChild(btnCerrar);
        overlay.appendChild(contenedorInterno);
        document.body.appendChild(overlay);

        const cerrarModal = () => overlay.remove();
        btnCerrar.addEventListener('click', cerrarModal);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) cerrarModal();
        });
    }

    function crearTarjetaPlato(plato, mostrarMacros = true, mostrarDias = false) {
        const platoContenedor = document.createElement('div');
        platoContenedor.className = 'plato-contenedor';

        if (mostrarMacros) {
            const cabeceraMacros = document.createElement('div');
            cabeceraMacros.style.display = 'flex';
            cabeceraMacros.style.justifyContent = 'space-between';
            cabeceraMacros.style.alignItems = 'center';
            cabeceraMacros.style.marginBottom = '12px';
            cabeceraMacros.style.paddingBottom = '8px';
            cabeceraMacros.style.borderBottom = '1px solid #eee';
            cabeceraMacros.style.fontSize = '0.9em';

            const etiquetaTipo = document.createElement('span');
            etiquetaTipo.textContent = (plato.tipo || 'OTRO').toUpperCase();
            etiquetaTipo.style.fontWeight = 'bold';
            etiquetaTipo.style.color = '#7f8c8d';
            cabeceraMacros.appendChild(etiquetaTipo);

            const contenedorDerecha = document.createElement('div');
            contenedorDerecha.style.display = 'flex';
            contenedorDerecha.style.gap = '15px';

            if (plato.kcal_totales) {
                const etiquetaKcal = document.createElement('span');
                etiquetaKcal.textContent = ` ${plato.kcal_totales} kcal`;
                etiquetaKcal.style.color = '#e67e22';
                etiquetaKcal.style.fontWeight = 'bold';
                contenedorDerecha.appendChild(etiquetaKcal);
            }
            if (plato.proteina_total) {
                const etiquetaProt = document.createElement('span');
                etiquetaProt.textContent = ` ${plato.proteina_total}g Prot`;
                etiquetaProt.style.color = '#2980b9';
                etiquetaProt.style.fontWeight = 'bold';
                contenedorDerecha.appendChild(etiquetaProt);
            }
            cabeceraMacros.appendChild(contenedorDerecha);
            platoContenedor.appendChild(cabeceraMacros);
        }

        const platoHeader = document.createElement('div');
        platoHeader.className = 'plato-header';

        if (plato.imagen && !plato.imagen.includes('imagen_no_encontrada')) {
            const img = document.createElement('img');
            img.className = 'plato-img';
            img.src = `${plato.imagen}?t=${Date.now()}`;
            img.alt = plato.nombre;
            img.onerror = () => img.style.display = 'none';
            platoHeader.appendChild(img);
        }

        const platoInfo = document.createElement('div');
        platoInfo.className = 'plato-info';

        const platoTitulo = document.createElement('h3');
        platoTitulo.className = 'plato-titulo';
        platoTitulo.textContent = plato.nombre;
        platoInfo.appendChild(platoTitulo);

        if (mostrarDias) {
            const badgeDias = document.createElement('div');
            const diasValidos = Array.isArray(plato.dias)
                ? plato.dias.map(d => d.toUpperCase()).filter(d => ordenDias.includes(d))
                : [];

            if (diasValidos.length > 0) {
                diasValidos.sort((a, b) => ordenDias.indexOf(a) - ordenDias.indexOf(b));
                badgeDias.className = 'dias-asignados-badge';
                badgeDias.textContent = `📅 ${diasValidos.map(d => etiquetasDiasCortas[d]).join(', ')}`;
            } else {
                badgeDias.className = 'dias-asignados-badge sin-dias';
                badgeDias.textContent = '📅 Sin día asignado';
            }
            platoInfo.appendChild(badgeDias);
        }

        const contenedorBotones = document.createElement('div');
        contenedorBotones.style.display = 'flex';
        contenedorBotones.style.gap = '10px';
        contenedorBotones.style.marginTop = '10px';
        contenedorBotones.style.flexWrap = 'wrap';

        if (plato.enlace_tiktok) {
            const btnTiktok = document.createElement('a');
            btnTiktok.className = 'btn-tiktok';
            btnTiktok.href = plato.enlace_tiktok;
            btnTiktok.target = '_blank';
            btnTiktok.textContent = 'Ver TikTok';
            btnTiktok.style.display = 'inline-block';
            btnTiktok.style.padding = '6px 12px';
            btnTiktok.style.backgroundColor = '#000';
            btnTiktok.style.color = '#fff';
            btnTiktok.style.textDecoration = 'none';
            btnTiktok.style.borderRadius = '4px';
            btnTiktok.style.fontSize = '0.9em';
            contenedorBotones.appendChild(btnTiktok);
        }

        const tipoParaAlternativa = (plato.tipo || '').toUpperCase();
        if (plato.kcal_totales && (tipoParaAlternativa === 'COMIDA' || tipoParaAlternativa === 'CENA')) {
            const btnAlternativas = document.createElement('button');
            btnAlternativas.textContent = 'Similar';
            btnAlternativas.style.padding = '6px 10px';
            btnAlternativas.style.backgroundColor = '#D4A373';
            btnAlternativas.style.color = 'white';
            btnAlternativas.style.border = 'none';
            btnAlternativas.style.borderRadius = '4px';
            btnAlternativas.style.cursor = 'pointer';
            btnAlternativas.style.fontSize = '0.9em';
            btnAlternativas.style.fontWeight = 'bold';

            const panelAlternativas = document.createElement('div');
            panelAlternativas.style.display = 'none';
            panelAlternativas.style.marginTop = '10px';
            panelAlternativas.style.padding = '12px';
            panelAlternativas.style.backgroundColor = '#faf0e5';
            panelAlternativas.style.border = '1px solid #d4b18f';
            panelAlternativas.style.borderRadius = '6px';
            panelAlternativas.style.fontSize = '0.9em';
            panelAlternativas.style.color = '#333';

            btnAlternativas.addEventListener('click', () => {
                if (panelAlternativas.style.display === 'block') {
                    panelAlternativas.style.display = 'none';
                    btnAlternativas.style.backgroundColor = '#D4A373';
                    return;
                }

                const misKcal = Number(plato.kcal_totales);
                const opciones = datosMenu.filter(p => {
                    if (p.id === plato.id) return false;
                    if (!p.kcal_totales) return false;
                    const tipoOpcion = (p.tipo || '').toUpperCase();
                    if (tipoOpcion !== 'COMIDA' && tipoOpcion !== 'CENA') return false;
                    return Math.abs(Number(p.kcal_totales) - misKcal) <= 50;
                });

                panelAlternativas.innerHTML = '';
                if (opciones.length === 0) {
                    panelAlternativas.innerHTML = '<i>No hay opciones similares en un rango de ±50 kcal.</i>';
                } else {
                    const tituloPanel = document.createElement('strong');
                    tituloPanel.textContent = `Opciones entre ${Math.round(misKcal - 50)} y ${Math.round(misKcal + 50)} kcal:`;
                    tituloPanel.style.display = 'block';
                    tituloPanel.style.marginBottom = '10px';
                    panelAlternativas.appendChild(tituloPanel);

                    const listaUl = document.createElement('ul');
                    listaUl.style.margin = '0';
                    listaUl.style.paddingLeft = '20px';

                    opciones.forEach(op => {
                        const li = document.createElement('li');
                        li.style.marginBottom = '6px';

                        const enlaceAlternativa = document.createElement('span');
                        enlaceAlternativa.textContent = op.nombre;
                        enlaceAlternativa.style.color = '#2980b9';
                        enlaceAlternativa.style.textDecoration = 'underline';
                        enlaceAlternativa.style.cursor = 'pointer';
                        enlaceAlternativa.style.fontWeight = 'bold';

                        enlaceAlternativa.addEventListener('click', () => {
                            abrirModalReceta(op);
                        });

                        const textoExtra = document.createTextNode(` (${op.tipo}) -  ${op.kcal_totales} kcal`);

                        li.appendChild(enlaceAlternativa);
                        li.appendChild(textoExtra);
                        listaUl.appendChild(li);
                    });
                    panelAlternativas.appendChild(listaUl);
                }

                panelAlternativas.style.display = 'block';
                btnAlternativas.style.backgroundColor = '#e7b787';
            });

            contenedorBotones.appendChild(btnAlternativas);
            platoInfo.appendChild(contenedorBotones);
            platoInfo.appendChild(panelAlternativas);
        } else {
            if (plato.enlace_tiktok) {
                platoInfo.appendChild(contenedorBotones);
            }
        }

        platoHeader.appendChild(platoInfo);
        platoContenedor.appendChild(platoHeader);

        if (plato.ingredientes && plato.ingredientes.length > 0) {
            const listaIngredientes = document.createElement('ul');
            listaIngredientes.className = 'ingredientes-lista';

            plato.ingredientes.forEach(ing => {
                const li = document.createElement('li');
                li.className = 'ingrediente-item';

                const spanNombre = document.createElement('span');
                spanNombre.className = 'ing-nombre';
                spanNombre.textContent = ing.ingrediente;

                const spanCantidad = document.createElement('span');
                spanCantidad.className = 'ing-cantidad';
                spanCantidad.textContent = ing.cantidad || '';

                li.appendChild(spanNombre);
                li.appendChild(spanCantidad);
                listaIngredientes.appendChild(li);
            });
            platoContenedor.appendChild(listaIngredientes);
        }

        return platoContenedor;
    }

    function renderizarMenu() {
        const diaSeleccionado = filtroDias.value;
        const criterioOrden = selectorOrden ? selectorOrden.value : 'defecto';
        const textoBusqueda = buscadorMenu ? normalizarTexto(buscadorMenu.value) : '';

        contenedorMenu.innerHTML = '';

        // 1. MODO BÚSQUEDA GLOBAL
        if (textoBusqueda !== '') {
            let resultados = datosMenu.filter(p => {
                const coincideNombre = normalizarTexto(p.nombre).includes(textoBusqueda);
                const coincideTipo = normalizarTexto(p.tipo).includes(textoBusqueda);
                const coincideId = String(p.id) === textoBusqueda.replace('#', '');
                const coincideIngrediente = Array.isArray(p.ingredientes) && p.ingredientes.some(ing =>
                    normalizarTexto(ing.ingrediente).includes(textoBusqueda)
                );
                return coincideNombre || coincideTipo || coincideId || coincideIngrediente;
            });

            if (criterioOrden === 'kcal_asc') {
                resultados.sort((a, b) => (a.kcal_totales || 99999) - (b.kcal_totales || 99999));
            } else if (criterioOrden === 'prot_desc') {
                resultados.sort((a, b) => (b.proteina_total || 0) - (a.proteina_total || 0));
            } else {
                resultados.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
            }

            const contenedorResultados = document.createElement('div');
            contenedorResultados.className = 'dia-card';

            const tituloResultados = document.createElement('h2');
            tituloResultados.className = 'dia-titulo';
            tituloResultados.style.display = 'flex';
            tituloResultados.style.justifyContent = 'space-between';
            tituloResultados.style.alignItems = 'center';
            tituloResultados.style.gap = '10px';

            const spanTexto = document.createElement('span');
            spanTexto.textContent = `Resultados (${resultados.length})`;
            tituloResultados.appendChild(spanTexto);

            const btnLimpiar = document.createElement('button');
            btnLimpiar.type = 'button';
            btnLimpiar.className = 'btn-limpiar-busqueda';
            btnLimpiar.textContent = '✕ Limpiar';
            btnLimpiar.addEventListener('click', () => {
                buscadorMenu.value = '';
                renderizarMenu();
            });
            tituloResultados.appendChild(btnLimpiar);

            contenedorResultados.appendChild(tituloResultados);

            if (resultados.length === 0) {
                contenedorResultados.innerHTML += '<p style="padding:1.5rem; color:#6c757d;">No se encontraron recetas que coincidan con tu búsqueda.</p>';
            } else {
                resultados.forEach(plato => {
                    const seccionItem = document.createElement('div');
                    seccionItem.className = 'comida-seccion';
                    seccionItem.appendChild(crearTarjetaPlato(plato, true, true));
                    contenedorResultados.appendChild(seccionItem);
                });
            }

            contenedorMenu.appendChild(contenedorResultados);
            return;
        }

        // 2. MODO ORDENADO POR CALORÍAS O PROTEÍNAS
        if (criterioOrden !== 'defecto') {
            let recetasFiltradas = datosMenu.filter(p => {
                const tipo = p.tipo ? p.tipo.toUpperCase() : "";
                return tipo === "COMIDA" || tipo === "CENA";
            });

            if (diaSeleccionado !== 'TODOS') {
                recetasFiltradas = recetasFiltradas.filter(p =>
                    Array.isArray(p.dias) && p.dias.map(d => d.toUpperCase()).includes(diaSeleccionado)
                );
            }

            if (criterioOrden === 'kcal_asc') {
                recetasFiltradas.sort((a, b) => (a.kcal_totales || 99999) - (b.kcal_totales || 99999));
            } else if (criterioOrden === 'prot_desc') {
                recetasFiltradas.sort((a, b) => (b.proteina_total || 0) - (a.proteina_total || 0));
            }

            const contenedorPlano = document.createElement('div');
            contenedorPlano.className = 'dia-card';

            const tituloLista = document.createElement('h2');
            tituloLista.className = 'dia-titulo';
            const textoOrden = criterioOrden === 'kcal_asc' ? 'Calorías (Menor a Mayor)' : 'Proteínas (Mayor a Menor)';
            tituloLista.textContent = `Comidas y Cenas ordenadas por ${textoOrden}`;
            contenedorPlano.appendChild(tituloLista);

            const recetasUnicas = Array.from(new Set(recetasFiltradas.map(a => a.id)))
                .map(id => recetasFiltradas.find(a => a.id === id));

            recetasUnicas.forEach(plato => {
                const seccionItem = document.createElement('div');
                seccionItem.className = 'comida-seccion';
                seccionItem.appendChild(crearTarjetaPlato(plato, true));
                contenedorPlano.appendChild(seccionItem);
            });

            if (recetasUnicas.length === 0) {
                contenedorPlano.innerHTML += '<p style="padding:15px">No hay comidas ni cenas para mostrar.</p>';
            }

            contenedorMenu.appendChild(contenedorPlano);
            return;
        }

        // 3. VISTA SEMANAL COMPLETA POR DÍAS
        const menuAgrupado = {};
        ordenDias.forEach(dia => menuAgrupado[dia] = []);

        datosMenu.forEach(plato => {
            if (Array.isArray(plato.dias)) {
                plato.dias.forEach(dia => {
                    const diaUpper = dia.toUpperCase();
                    if (menuAgrupado[diaUpper]) {
                        menuAgrupado[diaUpper].push({ ...plato });
                    }
                });
            }
        });

        ordenDias.forEach(dia => {
            const platosDelDia = menuAgrupado[dia];
            if (platosDelDia.length === 0) return;

            let totalKcalDia = 0;
            let totalProtDia = 0;
            platosDelDia.forEach(plato => {
                if (plato.kcal_totales) totalKcalDia += Number(plato.kcal_totales);
                if (plato.proteina_total) totalProtDia += Number(plato.proteina_total);
            });

            const diaCard = document.createElement('div');
            diaCard.className = 'dia-card';
            diaCard.id = `dia-${dia}`;

            const tituloDia = document.createElement('h2');
            tituloDia.className = 'dia-titulo';
            tituloDia.style.display = 'flex';
            tituloDia.style.justifyContent = 'space-between';
            tituloDia.style.alignItems = 'center';

            const spanDia = document.createElement('span');
            spanDia.textContent = dia;
            tituloDia.appendChild(spanDia);

            if (totalKcalDia > 0 || totalProtDia > 0) {
                const contenedorTotales = document.createElement('div');
                contenedorTotales.style.display = 'flex';
                contenedorTotales.style.gap = '15px';
                contenedorTotales.style.fontSize = '0.75em';

                if (totalKcalDia > 0) {
                    const spanKcal = document.createElement('span');
                    spanKcal.textContent = `${Math.round(totalKcalDia)} kcal`;
                    spanKcal.style.color = '#fffe';
                    contenedorTotales.appendChild(spanKcal);
                }

                if (totalProtDia > 0) {
                    const spanProt = document.createElement('span');
                    spanProt.textContent = `${Math.round(totalProtDia)}g Prot`;
                    spanProt.style.color = '#fffe';
                    contenedorTotales.appendChild(spanProt);
                }
                tituloDia.appendChild(contenedorTotales);
            }
            diaCard.appendChild(tituloDia);

            seccionesVisibles.forEach(seccion => {
                const platosDeEstaSeccion = platosDelDia.filter(p => {
                    const tipoPlato = p.tipo ? p.tipo.toUpperCase() : "";
                    return seccion.tipos.includes(tipoPlato);
                });

                if (platosDeEstaSeccion.length === 0) return;

                platosDeEstaSeccion.sort((a, b) => {
                    const tipoA = a.tipo ? a.tipo.toUpperCase() : "";
                    const tipoB = b.tipo ? b.tipo.toUpperCase() : "";
                    return seccion.tipos.indexOf(tipoA) - seccion.tipos.indexOf(tipoB);
                });

                const comidaSeccion = document.createElement(seccion.plegable ? 'details' : 'div');
                comidaSeccion.className = 'comida-seccion';
                if (seccion.plegable) {
                    comidaSeccion.style.cursor = 'pointer';
                    comidaSeccion.style.marginTop = '10px';
                    comidaSeccion.style.marginBottom = '10px';
                }

                let kcalSeccion = 0;
                let protSeccion = 0;
                platosDeEstaSeccion.forEach(p => {
                    if (p.kcal_totales) kcalSeccion += Number(p.kcal_totales);
                    if (p.proteina_total) protSeccion += Number(p.proteina_total);
                });

                const cabeceraSeccion = document.createElement(seccion.plegable ? 'summary' : 'div');
                cabeceraSeccion.style.display = 'flex';
                cabeceraSeccion.style.justifyContent = 'space-between';
                cabeceraSeccion.style.alignItems = 'center';
                cabeceraSeccion.style.borderBottom = '2px solid #ecf0f1';
                cabeceraSeccion.style.padding = '8px 5px';
                cabeceraSeccion.style.outline = 'none';
                cabeceraSeccion.style.listStyle = 'none';

                if (seccion.plegable) {
                    cabeceraSeccion.style.cursor = 'pointer';
                    cabeceraSeccion.style.borderRadius = '6px';
                    cabeceraSeccion.style.transition = 'background-color 0.2s ease';

                    cabeceraSeccion.addEventListener('mouseenter', () => {
                        cabeceraSeccion.style.backgroundColor = '#f8f9fa';
                    });
                    cabeceraSeccion.addEventListener('mouseleave', () => {
                        cabeceraSeccion.style.backgroundColor = 'transparent';
                    });
                }

                const tituloContenedor = document.createElement('div');
                tituloContenedor.style.display = 'flex';
                tituloContenedor.style.alignItems = 'center';
                tituloContenedor.style.gap = '8px';

                let iconoFlecha = null;
                if (seccion.plegable) {
                    iconoFlecha = document.createElement('span');
                    iconoFlecha.textContent = '▶';
                    iconoFlecha.style.fontSize = '0.8em';
                    iconoFlecha.style.color = '#e67e22';
                    iconoFlecha.style.transition = 'transform 0.2s ease';
                    tituloContenedor.appendChild(iconoFlecha);

                    comidaSeccion.addEventListener('toggle', () => {
                        iconoFlecha.textContent = comidaSeccion.open ? '▼' : '▶';
                    });
                }

                const tipoEtiqueta = document.createElement('span');
                tipoEtiqueta.className = 'tipo-comida';
                tipoEtiqueta.textContent = seccion.titulo;
                tipoEtiqueta.style.margin = '0';
                tituloContenedor.appendChild(tipoEtiqueta);

                cabeceraSeccion.appendChild(tituloContenedor);

                if (kcalSeccion > 0 || protSeccion > 0) {
                    const macrosSeccion = document.createElement('div');
                    macrosSeccion.style.display = 'flex';
                    macrosSeccion.style.gap = '15px';
                    macrosSeccion.style.fontSize = '0.9em';

                    if (kcalSeccion > 0) {
                        const sKcal = document.createElement('span');
                        sKcal.textContent = `${Math.round(kcalSeccion)} Kcal`;
                        sKcal.style.color = '#444';
                        sKcal.style.fontWeight = 'bold';
                        macrosSeccion.appendChild(sKcal);
                    }
                    if (protSeccion > 0) {
                        const sProt = document.createElement('span');
                        sProt.textContent = `${Math.round(protSeccion)}Gr Prot`;
                        sProt.style.color = '#444';
                        sProt.style.fontWeight = 'bold';
                        macrosSeccion.appendChild(sProt);
                    }
                    cabeceraSeccion.appendChild(macrosSeccion);
                }

                comidaSeccion.appendChild(cabeceraSeccion);

                const platosContenedorInner = document.createElement('div');
                platosContenedorInner.style.marginTop = '10px';

                platosDeEstaSeccion.forEach(plato => {
                    platosContenedorInner.appendChild(crearTarjetaPlato(plato, false));
                });

                comidaSeccion.appendChild(platosContenedorInner);
                diaCard.appendChild(comidaSeccion);
            });

            contenedorMenu.appendChild(diaCard);
        });
    }

    // =========================================
    // PANEL DE CONFIGURACIÓN
    // =========================================
    if (buscadorConfig) {
        buscadorConfig.addEventListener('input', renderizarPanelConfiguracion);
    }

    if (btnNuevaReceta) {
        btnNuevaReceta.addEventListener('click', () => {
            const maxId = datosMenu.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0);
            const nueva = {
                id: maxId + 1,
                nombre: "Nueva receta",
                tipo: "COMIDA",
                imagen: null,
                enlace_tiktok: null,
                kcal_totales: null,
                proteina_total: null,
                ingredientes: [
                    { ingrediente: "Ingrediente 1", cantidad: "100 gr" }
                ],
                dias: ["LUNES"]
            };
            datosMenu.unshift(nueva);
            guardarDirectoEnJson();
            if (buscadorConfig) buscadorConfig.value = '';
            renderizarPanelConfiguracion();
        });
    }

    if (btnDescargarJson) {
        btnDescargarJson.addEventListener('click', () => {
            const ordenado = [...datosMenu].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
            const blob = new Blob([JSON.stringify(ordenado, null, 4)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'menu.json';
            a.click();
            URL.revokeObjectURL(url);
        });
    }

    function renderizarPanelConfiguracion() {
        if (!listaRecetasConfig) return;
        listaRecetasConfig.innerHTML = '';
        const filtroTexto = buscadorConfig ? normalizarTexto(buscadorConfig.value) : '';

        datosMenu.forEach((plato, indexReal) => {
            if (filtroTexto) {
                const coincideNombre = normalizarTexto(plato.nombre).includes(filtroTexto);
                const coincideIng = (plato.ingredientes || []).some(i =>
                    normalizarTexto(i.ingrediente).includes(filtroTexto)
                );
                if (!coincideNombre && !coincideIng) return;
            }

            const card = document.createElement('div');
            card.className = 'config-card';

            const tipoActual = (plato.tipo || 'COMIDA').toUpperCase();
            const diasPlato = Array.isArray(plato.dias) ? plato.dias.map(d => d.toUpperCase()) : [];
            const tieneImg = plato.imagen && !plato.imagen.includes('imagen_no_encontrada');
            const inputFileId = `file-img-${plato.id}-${indexReal}`;

            card.innerHTML = `
                <div class="config-card-header">
                    <span class="config-id-badge">ID #${plato.id}</span>
                    <button type="button" class="btn-eliminar-receta">Eliminar receta</button>
                </div>

                <div class="config-grid-principal">
                    <div class="config-campo">
                        <label>Nombre de la receta</label>
                        <input type="text" class="config-input inp-nombre" value="${escaparHtml(plato.nombre || '')}">
                    </div>
                    <div class="config-campo">
                        <label>Tipo de comida</label>
                        <select class="config-select sel-tipo">
                            <option value="DESAYUNO" ${tipoActual === 'DESAYUNO' ? 'selected' : ''}>Desayuno</option>
                            <option value="ALMUERZO" ${tipoActual === 'ALMUERZO' ? 'selected' : ''}>Almuerzo</option>
                            <option value="COMIDA" ${tipoActual === 'COMIDA' ? 'selected' : ''}>Comida</option>
                            <option value="MERIENDA" ${tipoActual === 'MERIENDA' ? 'selected' : ''}>Merienda</option>
                            <option value="CENA" ${tipoActual === 'CENA' ? 'selected' : ''}>Cena</option>
                        </select>
                    </div>
                </div>

                <div class="config-macros-grid">
                    <div class="config-campo">
                        <label>Calorías totales (kcal)</label>
                        <input type="number" step="0.1" class="config-input inp-kcal" placeholder="0" value="${plato.kcal_totales ?? ''}">
                    </div>
                    <div class="config-campo">
                        <label>Proteína total (g)</label>
                        <input type="number" step="0.1" class="config-input inp-prot" placeholder="0" value="${plato.proteina_total ?? ''}">
                    </div>
                </div>

                <div class="config-dias-grupo">
                    <label>Días en el menú</label>
                    <div class="dias-pills">
                        ${ordenDias.map(dia => `
                            <button type="button" class="dia-pill-btn ${diasPlato.includes(dia) ? 'activo' : ''}" data-dia="${dia}">
                                ${etiquetasDiasCortas[dia]}
                            </button>
                        `).join('')}
                    </div>
                </div>

                <div>
                    <span class="config-ingredientes-titulo">Ingredientes y cantidades</span>
                    <div class="lista-ing-editable"></div>
                    <button type="button" class="btn-add-ing">+ Añadir ingrediente</button>
                </div>

                <div class="config-extras-grid">
                    <div class="config-campo">
                        <label>Imagen del plato</label>
                        <div class="config-imagen-box">
                            <img src="${tieneImg ? escaparHtml(plato.imagen) + '?t=' + Date.now() : ''}"
                                 class="config-img-preview ${tieneImg ? '' : 'oculto'}"
                                 alt="Vista previa">
                            <label for="${inputFileId}" class="btn-subir-img">📷 Subir imagen</label>
                            <input type="file" id="${inputFileId}" accept="image/*" class="inp-file-img oculto">
                        </div>
                        <input type="text" class="config-input inp-imagen" placeholder="imagenes/001_plato.png" value="${escaparHtml(plato.imagen || '')}">
                    </div>
                    <div class="config-campo">
                        <label>Enlace TikTok</label>
                        <input type="url" class="config-input inp-tiktok" placeholder="https://..." value="${escaparHtml(plato.enlace_tiktok || '')}">
                    </div>
                </div>
            `;

            card.querySelector('.inp-nombre').addEventListener('input', (e) => {
                datosMenu[indexReal].nombre = e.target.value;
                guardarDirectoEnJson();
            });

            card.querySelector('.sel-tipo').addEventListener('change', (e) => {
                datosMenu[indexReal].tipo = e.target.value;
                guardarDirectoEnJson();
            });

            card.querySelector('.inp-kcal').addEventListener('input', (e) => {
                datosMenu[indexReal].kcal_totales = e.target.value === '' ? null : Number(e.target.value);
                guardarDirectoEnJson();
            });

            card.querySelector('.inp-prot').addEventListener('input', (e) => {
                datosMenu[indexReal].proteina_total = e.target.value === '' ? null : Number(e.target.value);
                guardarDirectoEnJson();
            });

            const inpFile = card.querySelector('.inp-file-img');
            const inpRutaImg = card.querySelector('.inp-imagen');
            const imgPreview = card.querySelector('.config-img-preview');

            inpFile.addEventListener('change', (e) => {
                const archivo = e.target.files[0];
                if (!archivo) return;

                if (estadoGuardado) {
                    estadoGuardado.textContent = '⏳ Subiendo imagen...';
                    estadoGuardado.classList.remove('aviso');
                }

                const reader = new FileReader();
                reader.onload = async () => {
                    try {
                        const res = await fetch('/subir-imagen', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                id: datosMenu[indexReal].id,
                                nombre: datosMenu[indexReal].nombre,
                                filename: archivo.name,
                                imagen_base64: reader.result
                            })
                        });

                        const resultado = await res.json();
                        if (!res.ok || !resultado.ok) {
                            throw new Error(resultado.error || 'Error al subir imagen');
                        }

                        datosMenu[indexReal].imagen = resultado.ruta;
                        inpRutaImg.value = resultado.ruta;
                        imgPreview.src = `${resultado.ruta}?t=${Date.now()}`;
                        imgPreview.classList.remove('oculto');
                        guardarDirectoEnJson();
                    } catch (err) {
                        console.error(err);
                        if (estadoGuardado) {
                            estadoGuardado.textContent = '⚠️ Error al subir la imagen. Comprueba que server.py esté activo.';
                            estadoGuardado.classList.add('aviso');
                        }
                    }
                };
                reader.readAsDataURL(archivo);
            });

            inpRutaImg.addEventListener('input', (e) => {
                const val = e.target.value.trim();
                datosMenu[indexReal].imagen = val === '' ? null : val;
                if (val) {
                    imgPreview.src = `${val}?t=${Date.now()}`;
                    imgPreview.classList.remove('oculto');
                } else {
                    imgPreview.classList.add('oculto');
                }
                guardarDirectoEnJson();
            });

            card.querySelector('.inp-tiktok').addEventListener('input', (e) => {
                datosMenu[indexReal].enlace_tiktok = e.target.value.trim() === '' ? null : e.target.value.trim();
                guardarDirectoEnJson();
            });

            card.querySelectorAll('.dia-pill-btn').forEach(btnDia => {
                btnDia.addEventListener('click', () => {
                    const dia = btnDia.dataset.dia;
                    if (!Array.isArray(datosMenu[indexReal].dias)) {
                        datosMenu[indexReal].dias = [];
                    }
                    datosMenu[indexReal].dias = datosMenu[indexReal].dias.map(d => d.toUpperCase());
                    const pos = datosMenu[indexReal].dias.indexOf(dia);
                    if (pos === -1) {
                        datosMenu[indexReal].dias.push(dia);
                        btnDia.classList.add('activo');
                    } else {
                        datosMenu[indexReal].dias.splice(pos, 1);
                        btnDia.classList.remove('activo');
                    }
                    guardarDirectoEnJson();
                });
            });

            const contenedorIng = card.querySelector('.lista-ing-editable');
            if (!Array.isArray(datosMenu[indexReal].ingredientes)) {
                datosMenu[indexReal].ingredientes = [];
            }

            datosMenu[indexReal].ingredientes.forEach((ing, ingIdx) => {
                const filaIng = document.createElement('div');
                filaIng.className = 'config-ing-fila';
                filaIng.innerHTML = `
                    <input type="text" class="config-input inp-ing-nombre" placeholder="Ingrediente" value="${escaparHtml(ing.ingrediente || '')}">
                    <input type="text" class="config-input inp-ing-cant" placeholder="Cantidad" value="${escaparHtml(ing.cantidad || '')}">
                    <button type="button" class="btn-quitar-ing" title="Eliminar ingrediente">✕</button>
                `;

                filaIng.querySelector('.inp-ing-nombre').addEventListener('input', (e) => {
                    datosMenu[indexReal].ingredientes[ingIdx].ingrediente = e.target.value;
                    guardarDirectoEnJson();
                });

                filaIng.querySelector('.inp-ing-cant').addEventListener('input', (e) => {
                    datosMenu[indexReal].ingredientes[ingIdx].cantidad = e.target.value;
                    guardarDirectoEnJson();
                });

                filaIng.querySelector('.btn-quitar-ing').addEventListener('click', () => {
                    datosMenu[indexReal].ingredientes.splice(ingIdx, 1);
                    guardarDirectoEnJson();
                    renderizarPanelConfiguracion();
                });

                contenedorIng.appendChild(filaIng);
            });

            card.querySelector('.btn-add-ing').addEventListener('click', () => {
                datosMenu[indexReal].ingredientes.push({ ingrediente: '', cantidad: '' });
                guardarDirectoEnJson();
                renderizarPanelConfiguracion();
            });

            card.querySelector('.btn-eliminar-receta').addEventListener('click', () => {
                if (confirm(`¿Eliminar la receta "${plato.nombre}"?`)) {
                    datosMenu.splice(indexReal, 1);
                    guardarDirectoEnJson();
                    renderizarPanelConfiguracion();
                }
            });

            listaRecetasConfig.appendChild(card);
        });
    }

    function escaparHtml(texto) {
        return String(texto)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }
});
