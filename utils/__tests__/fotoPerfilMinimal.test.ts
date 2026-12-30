import { candidatasFotoPerfil, inicialesPerfil, resolverFotoPerfil } from '@/utils/fotoPerfilMinimal';
import { ocultarFlotantesEnRuta } from '@/components/navigation/rutasSinFlotantes';

describe('foto del perfil minimalista', () => {
  it('usa los mismos campos y prioridad del perfil clásico', () => {
    expect(candidatasFotoPerfil({ esMecanico: false, fotoMecanico: '/m.jpg', fotoTaller: '/t.jpg', fotoUsuario: '/u.jpg' }))
      .toEqual(['/t.jpg', '/u.jpg']);
    expect(candidatasFotoPerfil({ esMecanico: true, fotoMecanico: '/m.jpg', fotoTaller: '/t.jpg', fotoUsuario: '/u.jpg' }))
      .toEqual(['/m.jpg', '/t.jpg', '/u.jpg']);
    expect(candidatasFotoPerfil({ esMecanico: false, fotoTaller: null, fotoUsuario: '/u.jpg' })).toEqual(['/u.jpg']);
    expect(candidatasFotoPerfil({ esMecanico: true })).toEqual([]);
  });

  it('resuelve rutas relativas y conserva las absolutas', () => {
    expect(resolverFotoPerfil('/media/t.jpg', 'https://api.example.com')).toBe('https://api.example.com/media/t.jpg');
    expect(resolverFotoPerfil('media/t.jpg', 'https://api.example.com/')).toBe('https://api.example.com/media/t.jpg');
    expect(resolverFotoPerfil('https://cdn.example.com/a.jpg', null)).toBe('https://cdn.example.com/a.jpg');
    expect(resolverFotoPerfil('blob:https://example.com/1', null)).toBe('blob:https://example.com/1');
    expect(resolverFotoPerfil('file:///tmp/a.jpg', null)).toBe('file:///tmp/a.jpg');
    expect(resolverFotoPerfil('/media/t.jpg', null)).toBeNull();
    expect(resolverFotoPerfil('', 'https://api.example.com')).toBeNull();
  });

  it('genera iniciales cuando no hay foto', () => {
    expect(inicialesPerfil('Taller Los Álamos')).toBe('TÁ');
    expect(inicialesPerfil('Sebastián Márquez')).toBe('SM');
    expect(inicialesPerfil('Ana')).toBe('A');
    expect(inicialesPerfil('')).toBe('?');
  });
});

describe('botones flotantes', () => {
  it('se ocultan en el perfil y sus configuraciones', () => {
    for (const ruta of ['/perfil', '/(tabs)/perfil', '/configuracion-perfil', '/configuracion-horarios', '/creditos', '/creditos/saldo', '/mis-servicios', '/privacidad-datos', '/gestion-equipo']) {
      expect(ocultarFlotantesEnRuta(ruta)).toBe(true);
    }
  });

  it('siguen visibles en el resto de la app', () => {
    for (const ruta of ['/', '/cotizaciones', '/bandeja', '/calendario', '/ordenes', '/chats', '']) {
      expect(ocultarFlotantesEnRuta(ruta)).toBe(false);
    }
  });
});
