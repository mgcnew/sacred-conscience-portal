import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { STORAGE_KEYS } from '@/constants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import {
  User,
  Heart,
  Check,
  X,
  Camera,
  Loader2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  RotateCcw,
  Upload,
  PenLine,
  Pencil,
  Printer,
  ShieldCheck,
  CalendarCheck,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { PageContainer, PageHeader } from '@/components/shared';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { APP_CONFIG } from '@/config/app';
import SignatureCanvas from 'react-signature-canvas';

const anamneseSchema = z.object({
  nome_completo: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  data_nascimento: z.string().min(1, 'Data de nascimento é obrigatória'),
  documento_tipo: z.enum(['cpf', 'rg'], { required_error: 'Selecione o tipo de documento' }),
  documento_valor: z.string().min(5, 'Documento inválido'),
  telefone: z.string().min(10, 'Telefone deve ter pelo menos 10 dígitos'),
  contato_emergencia: z.string().min(10, 'Contato de emergência é obrigatório'),
  nome_contato_emergencia: z.string().min(2, 'Nome do contato de emergência é obrigatório'),
  parentesco_contato: z.string().optional(),
  // Como conheceu
  como_conheceu: z.string().min(1, 'Informe como conheceu o templo'),
  indicado_por: z.string().optional(),
  // Saúde - com opção de negar
  sem_doencas: z.boolean(),
  pressao_alta: z.boolean(),
  problemas_cardiacos: z.boolean(),
  historico_convulsivo: z.boolean(),
  diabetes: z.boolean(),
  problemas_respiratorios: z.boolean(),
  problemas_renais: z.boolean(),
  problemas_hepaticos: z.boolean(),
  transtorno_psiquiatrico: z.boolean(),
  transtorno_psiquiatrico_qual: z.string().optional(),
  gestante_lactante: z.boolean(),
  uso_medicamentos: z.string().optional(),
  uso_antidepressivos: z.boolean(),
  tipo_antidepressivo: z.string().optional(),
  alergias: z.string().optional(),
  cirurgias_recentes: z.string().optional(),
  outras_condicoes: z.string().optional(),
  historico_familiar_psiquiatrico: z.boolean(),
  acompanhamento_psicologico: z.boolean(),
  // Substâncias - com opção de negar
  sem_vicios: z.boolean(),
  tabaco: z.boolean(),
  tabaco_frequencia: z.string().optional(),
  alcool: z.boolean(),
  alcool_frequencia: z.string().optional(),
  cannabis: z.boolean(),
  outras_substancias: z.string().optional(),
  // Experiência
  ja_consagrou: z.boolean(),
  quantas_vezes_consagrou: z.string().optional(),
  como_foi_experiencia: z.string().optional(),
  intencao: z.string().optional(),
  restricao_alimentar: z.string().optional(),
  momento_atual: z.string().optional(),
  // Consentimentos
  aceite_contraindicacoes: z.boolean().refine(val => val === true, 'Você deve aceitar as contraindicações'),
  aceite_livre_vontade: z.boolean().refine(val => val === true, 'Você deve confirmar sua livre vontade'),
  aceite_termo_responsabilidade: z.boolean().refine(val => val === true, 'Você deve aceitar o termo de responsabilidade'),
  aceite_permanencia: z.boolean().refine(val => val === true, 'Você deve aceitar permanecer no templo até estar bem'),
  aceite_uso_imagem: z.boolean(),
  assinatura: z.string().min(100, 'A assinatura é obrigatória'),
});

type AnamneseFormData = z.infer<typeof anamneseSchema>;

// Ficha de Anamnese com Assinatura Digital
const Anamnese: React.FC = () => {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sigPad = useRef<SignatureCanvas>(null);

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [existingAnamnese, setExistingAnamnese] = useState<AnamneseFormData | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<'view' | 'edit' | 'new'>('new');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [showContraindicacaoModal, setShowContraindicacaoModal] = useState(false);
  const [isIncomplete, setIsIncomplete] = useState(false);
  const [isFullScreenSignature, setIsFullScreenSignature] = useState(false);

  // Estados para upload de documentos
  const [documentoFrenteUrl, setDocumentoFrenteUrl] = useState<string | null>(null);
  const [documentoVersoUrl, setDocumentoVersoUrl] = useState<string | null>(null);
  const [isUploadingDocFrente, setIsUploadingDocFrente] = useState(false);
  const [isUploadingDocVerso, setIsUploadingDocVerso] = useState(false);
  const docFrenteInputRef = useRef<HTMLInputElement>(null);
  const docVersoInputRef = useRef<HTMLInputElement>(null);
  const docFrenteCameraRef = useRef<HTMLInputElement>(null);
  const docVersoCameraRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<AnamneseFormData>({
    nome_completo: '',
    data_nascimento: '',
    documento_tipo: 'cpf',
    documento_valor: '',
    telefone: '',
    contato_emergencia: '',
    nome_contato_emergencia: '',
    parentesco_contato: '',
    como_conheceu: '',
    indicado_por: '',
    sem_doencas: false,
    pressao_alta: false,
    problemas_cardiacos: false,
    historico_convulsivo: false,
    diabetes: false,
    problemas_respiratorios: false,
    problemas_renais: false,
    problemas_hepaticos: false,
    transtorno_psiquiatrico: false,
    transtorno_psiquiatrico_qual: '',
    gestante_lactante: false,
    uso_medicamentos: '',
    uso_antidepressivos: false,
    tipo_antidepressivo: '',
    alergias: '',
    cirurgias_recentes: '',
    outras_condicoes: '',
    historico_familiar_psiquiatrico: false,
    acompanhamento_psicologico: false,
    sem_vicios: false,
    tabaco: false,
    tabaco_frequencia: '',
    alcool: false,
    alcool_frequencia: '',
    cannabis: false,
    outras_substancias: '',
    ja_consagrou: false,
    quantas_vezes_consagrou: '',
    como_foi_experiencia: '',
    intencao: '',
    restricao_alimentar: '',
    momento_atual: '',
    aceite_contraindicacoes: false,
    aceite_livre_vontade: false,
    aceite_termo_responsabilidade: false,
    aceite_permanencia: false,
    aceite_uso_imagem: false,
    assinatura: '',
  });

  useEffect(() => {
    const fetchAnamnese = async () => {
      if (!user) return;

      // Buscar avatar e dados do profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('avatar_url, full_name, birth_date')
        .eq('id', user.id)
        .single();
      
      if (profileData?.avatar_url) {
        setAvatarUrl(profileData.avatar_url);
      }

      // Always check if user has existing anamnese in database first
      const { data, error } = await supabase
        .from('anamneses')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (!error && data) {
        // User has existing anamnese - load from database
        if (data.updated_at) {
          setUpdatedAt(data.updated_at);
        }
        const mapped: AnamneseFormData = {
          nome_completo: data.nome_completo,
          data_nascimento: data.data_nascimento,
          documento_tipo: data.documento_tipo || 'cpf',
          documento_valor: data.documento_valor || '',
          telefone: data.telefone,
          contato_emergencia: data.contato_emergencia,
          nome_contato_emergencia: data.nome_contato_emergencia || '',
          parentesco_contato: data.parentesco_contato || '',
          como_conheceu: data.como_conheceu || '',
          indicado_por: data.indicado_por || '',
          sem_doencas: data.sem_doencas || false,
          pressao_alta: data.pressao_alta,
          problemas_cardiacos: data.problemas_cardiacos,
          historico_convulsivo: data.historico_convulsivo,
          diabetes: data.diabetes,
          problemas_respiratorios: data.problemas_respiratorios || false,
          problemas_renais: data.problemas_renais || false,
          problemas_hepaticos: data.problemas_hepaticos || false,
          transtorno_psiquiatrico: data.transtorno_psiquiatrico || false,
          transtorno_psiquiatrico_qual: data.transtorno_psiquiatrico_qual || '',
          gestante_lactante: data.gestante_lactante || false,
          uso_medicamentos: data.uso_medicamentos || '',
          uso_antidepressivos: data.uso_antidepressivos,
          tipo_antidepressivo: data.tipo_antidepressivo || '',
          alergias: data.alergias || '',
          cirurgias_recentes: data.cirurgias_recentes || '',
          outras_condicoes: data.outras_condicoes || '',
          historico_familiar_psiquiatrico: data.historico_familiar_psiquiatrico ?? false,
          acompanhamento_psicologico: data.acompanhamento_psicologico ?? false,
          sem_vicios: data.sem_vicios || false,
          tabaco: data.tabaco,
          tabaco_frequencia: data.tabaco_frequencia || '',
          alcool: data.alcool,
          alcool_frequencia: data.alcool_frequencia || '',
          cannabis: data.cannabis || false,
          outras_substancias: data.outras_substancias || '',
          ja_consagrou: data.ja_consagrou,
          quantas_vezes_consagrou: data.quantas_vezes_consagrou || '',
          como_foi_experiencia: data.como_foi_experiencia || '',
          intencao: data.intencao || '',
          restricao_alimentar: data.restricao_alimentar || '',
          momento_atual: data.momento_atual || '',
          aceite_contraindicacoes: data.aceite_contraindicacoes ?? false,
          aceite_livre_vontade: data.aceite_livre_vontade ?? false,
          aceite_termo_responsabilidade: data.aceite_termo_responsabilidade ?? false,
          aceite_permanencia: data.aceite_permanencia ?? false,
          aceite_uso_imagem: data.aceite_uso_imagem ?? false,
          assinatura: data.assinatura || '',
        };
        setFormData(mapped);
        setExistingAnamnese(mapped);

        // Carregar URLs das fotos do documento nos estados locais
        if (data.documento_frente_url) setDocumentoFrenteUrl(data.documento_frente_url);
        if (data.documento_verso_url) setDocumentoVersoUrl(data.documento_verso_url);

        // Verificar se faltam novos campos obrigatórios
        const incomplete = !mapped.documento_valor || !mapped.assinatura;
        setIsIncomplete(incomplete);
        
        setViewMode(prev => prev === 'edit' ? 'edit' : 'view'); // Preserva edição em andamento
        // Clear any draft since we have real data
        try {
          localStorage.removeItem(STORAGE_KEYS.ANAMNESE_DRAFT);
        } catch (e) {
          console.error('Failed to clear draft:', e);
        }
      } else if (loadFromLocalStorage(user.id)) {
        // A ficha dizia "rascunho salvo", mas nunca lia o rascunho de volta:
        // quem saía no meio recomeçava do zero.
        const rascunho = loadFromLocalStorage(user.id)!;
        setFormData(prev => ({ ...prev, ...rascunho }));
        setLastSaved(new Date());
      } else if (profileData) {
        // Se não tem anamnese mas tem dados no profile, pré-preencher
        if (profileData.full_name || profileData.birth_date) {
          setFormData(prev => ({
            ...prev,
            nome_completo: profileData.full_name || prev.nome_completo,
            data_nascimento: profileData.birth_date || prev.data_nascimento,
          }));
        }
      }

      setIsFetching(false);
    };

    fetchAnamnese();
  }, [user]);

  // Save form data to localStorage
  const saveToLocalStorage = (data: AnamneseFormData) => {
    try {
      // Guarda de quem é o rascunho: num aparelho dividido, a ficha de uma
      // pessoa não pode aparecer preenchida para outra.
      localStorage.setItem(STORAGE_KEYS.ANAMNESE_DRAFT, JSON.stringify({ userId: user?.id, data }));
      setLastSaved(new Date());
    } catch (err) {
      console.error('Failed to save to localStorage:', err);
    }
  };

  // Load form data from localStorage
  function loadFromLocalStorage(userId: string): Partial<AnamneseFormData> | null {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ANAMNESE_DRAFT);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      return parsed?.userId === userId && parsed.data ? parsed.data : null;
    } catch (err) {
      console.error('Failed to load from localStorage:', err);
      return null;
    }
  }

  // Clear localStorage after successful submit
  const clearLocalStorage = () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.ANAMNESE_DRAFT);
    } catch (err) {
      console.error('Failed to clear localStorage:', err);
    }
  };

  const updateField = <K extends keyof AnamneseFormData>(field: K, value: AnamneseFormData[K]) => {
    setFormData(prev => {
      const updatedData = { ...prev, [field]: value };
      // Auto-save to localStorage on every field change
      saveToLocalStorage(updatedData);
      return updatedData;
    });
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const updateMultipleFields = (updates: Partial<AnamneseFormData>) => {
    setFormData(prev => {
      const updatedData = { ...prev, ...updates };
      saveToLocalStorage(updatedData);
      return updatedData;
    });
  };

  const hasContraindicacoes = formData.pressao_alta || 
    formData.problemas_cardiacos || 
    formData.historico_convulsivo || 
    formData.uso_antidepressivos ||
    formData.transtorno_psiquiatrico ||
    formData.gestante_lactante;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Arquivo inválido', { description: 'Selecione uma imagem.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Arquivo muito grande', { description: 'Máximo 5MB.' });
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      const newAvatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: newAvatarUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setAvatarUrl(newAvatarUrl);
      toast.success('Foto atualizada!');
    } catch (error) {
      console.error('Erro no upload:', error);
      toast.error('Erro ao enviar foto');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleDocumentUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    side: 'frente' | 'verso'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Arquivo inválido', { description: 'Selecione uma imagem.' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Arquivo muito grande', { description: 'Máximo 10MB.' });
      return;
    }

    const setUploading = side === 'frente' ? setIsUploadingDocFrente : setIsUploadingDocVerso;
    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/doc_${side}_${Date.now()}.${fileExt}`;

      console.log('Supabase Upload iniciando bucket: anamnese-files, file:', fileName);

      const { error: uploadError } = await supabase.storage
        .from('anamnese-files')
        .upload(fileName, file, { upsert: true });

      if (uploadError) {
        console.error('Supabase Upload Error:', uploadError);
        throw new Error(uploadError.message);
      }

      const { data: urlData } = supabase.storage
        .from('anamnese-files')
        .getPublicUrl(fileName);

      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      // Salvar URL na tabela anamneses
      const column = side === 'frente' ? 'documento_frente_url' : 'documento_verso_url';
      const { error: dbError } = await supabase
        .from('anamneses')
        .upsert(
          { user_id: user.id, [column]: publicUrl },
          { onConflict: 'user_id' }
        );

      if (dbError) {
        console.error('Erro ao salvar URL no banco:', dbError);
        toast.error('Upload feito, mas não foi possível salvar no banco: ' + dbError.message);
      } else {
        if (side === 'frente') setDocumentoFrenteUrl(publicUrl);
        else setDocumentoVersoUrl(publicUrl);
        toast.success(`Documento (${side}) enviado com sucesso!`);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Erro desconhecido';
      console.error('Erro no upload:', error);
      toast.error('Erro ao enviar documento', { description: msg });
    } finally {
      setUploading(false);
      // Limpar inputs para permitir re-upload do mesmo arquivo
      if (side === 'frente') {
        if (docFrenteInputRef.current) docFrenteInputRef.current.value = '';
        if (docFrenteCameraRef.current) docFrenteCameraRef.current.value = '';
      }
      if (side === 'verso') {
        if (docVersoInputRef.current) docVersoInputRef.current.value = '';
        if (docVersoCameraRef.current) docVersoCameraRef.current.value = '';
      }
    }
  };

  const nextStep = () => {
    // Validar campos do passo atual antes de prosseguir
    const currentErrors: Record<string, string> = {};
    
    if (step === 1) {
      if (!formData.nome_completo || formData.nome_completo.length < 3) 
        currentErrors.nome_completo = 'Nome deve ter pelo menos 3 caracteres';
      if (!formData.data_nascimento) 
        currentErrors.data_nascimento = 'Data de nascimento é obrigatória';
      if (!formData.documento_valor || formData.documento_valor.length < 5)
        currentErrors.documento_valor = 'Documento inválido';
      if (!formData.telefone || formData.telefone.length < 10) 
        currentErrors.telefone = 'Telefone inválido';
      if (!formData.nome_contato_emergencia || formData.nome_contato_emergencia.length < 2) 
        currentErrors.nome_contato_emergencia = 'Nome do contato é obrigatório';
      if (!formData.contato_emergencia || formData.contato_emergencia.length < 10) 
        currentErrors.contato_emergencia = 'Telefone de emergência inválido';
      if (!formData.como_conheceu) 
        currentErrors.como_conheceu = 'Informe como nos conheceu';
    }

    if (step === 2) {
      if (!formData.sem_doencas && 
          !formData.pressao_alta && 
          !formData.problemas_cardiacos && 
          !formData.historico_convulsivo && 
          !formData.diabetes && 
          !formData.problemas_respiratorios && 
          !formData.problemas_renais && 
          !formData.problemas_hepaticos && 
          !formData.transtorno_psiquiatrico && 
          !formData.gestante_lactante) {
        setErrors({ saude: 'Marque o que se aplica a você, ou "Nenhuma destas se aplica a mim".' });
        toast.error('Falta responder sobre sua saúde', {
          description: 'Marque o que se aplica a você, ou "Nenhuma destas se aplica a mim".',
        });
        return;
      }
    }

    if (step === 4) {
      if (!formData.intencao || formData.intencao.trim().length < 5) {
        currentErrors.intencao = 'Por favor, descreva brevemente sua intenção';
      }
    }

    if (step === 5) {
      if (!formData.aceite_contraindicacoes || !formData.aceite_livre_vontade || !formData.aceite_termo_responsabilidade || !formData.aceite_permanencia) {
        toast.error('Faltam termos', {
          description: 'Para assinar, confirme os quatro compromissos. O uso de imagem é opcional.',
        });
        return;
      }
    }

    if (step === 6) {
      if (!formData.assinatura || formData.assinatura.length < 100) {
        toast.error('Falta a assinatura', {
          description: 'Toque em "Assinar" para assinar com o dedo.',
        });
        return;
      }
    }

    if (Object.keys(currentErrors).length > 0) {
      setErrors(currentErrors);
      toast.error('Faltam algumas respostas', {
        description: 'Os campos que precisam de atenção estão marcados.',
      });
      return;
    }

    setErrors({});
    irPara(step + 1);
  };

  const irPara = (n: number) => {
    setStep(n);
    // No celular o passo novo começava no meio da tela, onde o anterior parou.
    window.scrollTo({ top: 0 });
  };

  const handleSubmit = async () => {
    setErrors({});

    try {
      anamneseSchema.parse(formData);
    } catch (err) {
      if (err instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        err.errors.forEach((e) => {
          if (e.path[0]) {
            newErrors[e.path[0].toString()] = e.message;
          }
        });
        setErrors(newErrors);
        toast.error('Campos obrigatórios', {
          description: 'Por favor, verifique os campos destacados.',
        });
        return;
      }
    }

    if (!user) return;

    setIsLoading(true);

    const payload = {
      user_id: user.id,
      ...formData,
    };

    let error;

    if (existingAnamnese) {
      const { error: updateError } = await supabase
        .from('anamneses')
        .update(payload)
        .eq('user_id', user.id);
      error = updateError;
    } else {
      const { error: insertError } = await supabase
        .from('anamneses')
        .insert(payload);
      error = insertError;
    }

    setIsLoading(false);

    if (error) {
      toast.error('Erro ao salvar', {
        description: error.message,
      });
    } else {
      // Atualizar profile com nome, data de nascimento e origem
      const referralSource = formData.como_conheceu === 'indicacao' 
        ? 'Indicação' 
        : formData.como_conheceu === 'instagram' ? 'Instagram'
        : formData.como_conheceu === 'facebook' ? 'Facebook'
        : formData.como_conheceu === 'google' ? 'Google'
        : formData.como_conheceu === 'youtube' ? 'YouTube'
        : formData.como_conheceu === 'evento' ? 'Evento/Palestra'
        : formData.como_conheceu || null;

      await supabase
        .from('profiles')
        .update({
          full_name: formData.nome_completo,
          birth_date: formData.data_nascimento,
          referral_source: referralSource,
          referral_name: formData.indicado_por || null,
        })
        .eq('id', user.id);

      // Clear localStorage after successful submission
      clearLocalStorage();
      setExistingAnamnese(formData);
      setViewMode('view');
      setStep(1);
      
      // Verificar se há contraindicações e mostrar modal
      if (hasContraindicacoes) {
        setShowContraindicacaoModal(true);
      } else {
        toast.success(existingAnamnese ? 'Ficha atualizada!' : 'Ficha salva!', {
          description: 'Sua ficha de anamnese foi salva com sucesso.',
        });
      }
    }
  };

  const renderFullScreenSignature = () => {
    if (!isFullScreenSignature) return null;

    // Girar a tela só funciona em alguns celulares; onde não funciona, segue
    // na vertical mesmo.
    const orientacao = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    const destravarTela = () => {
      try {
        orientacao?.unlock?.();
      } catch {
        /* sem suporte */
      }
    };

    const handleOpen = () => {
      orientacao?.lock?.('landscape').catch(() => undefined);
    };

    const handleClose = () => {
      destravarTela();
      setIsFullScreenSignature(false);
    };

    const handleSave = () => {
      if (sigPad.current && !sigPad.current.isEmpty()) {
        updateField('assinatura', sigPad.current.toDataURL());
        destravarTela();
        setIsFullScreenSignature(false);
      } else {
        toast.error('Ainda não tem assinatura', { description: 'Assine com o dedo no espaço branco.' });
      }
    };

    return (
      <div
        className="fixed inset-0 z-[100] bg-background flex flex-col animate-in fade-in duration-300 overflow-hidden"
        ref={(el) => { if (el) handleOpen(); }}
      >
        <div className="w-full h-full flex flex-col p-3 md:p-8 gap-3 max-w-5xl mx-auto">
          {/* Header */}
          <div className="flex justify-between items-center">
            <div className="flex flex-col">
              <h2 className="font-display text-lg font-semibold">Sua assinatura</h2>
              <p className="text-sm text-muted-foreground">
                Assine com o dedo no espaço branco.
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClose}
              aria-label="Fechar sem assinar"
              className="rounded-full"
            >
              <X className="w-6 h-6" />
            </Button>
          </div>

          {/* Canvas */}
          <div className="flex-1 bg-white rounded-2xl border border-border overflow-hidden relative cursor-crosshair">

            {/* Linha guia */}
            <div className="absolute bottom-[30%] left-[5%] right-[5%] pointer-events-none">
              <div className="border-b-2 border-dashed border-border" />
              <p className="text-[10px] text-muted-foreground mt-1 select-none">Assine acima desta linha</p>
            </div>

            <SignatureCanvas
              ref={sigPad}
              penColor="black"
              minWidth={1.5}
              maxWidth={3}
              canvasProps={{ className: 'signature-canvas w-full h-full' }}
            />
          </div>

          {/* Dica mobile portrait */}
          <div className="flex md:hidden items-center justify-center gap-2 text-xs text-muted-foreground portrait:flex landscape:hidden">
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Vire o celular na horizontal para mais espaço</span>
          </div>

          {/* Ações */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => sigPad.current?.clear()}
              className="gap-2 shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Limpar
            </Button>
            <Button
              variant="ghost"
              className="flex-1"
              onClick={handleClose}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              className="flex-1 gap-2"
            >
              <Check className="w-4 h-4" />
              Usar esta assinatura
            </Button>
          </div>
        </div>
      </div>
    );
  };

  // WhatsApp do líder facilitador para contraindicações (da configuração centralizada)
  const whatsappLider = APP_CONFIG.contacts.whatsappLider;
  const liderPrimeiroNome = APP_CONFIG.contacts.liderNome.split(' ')[0];
  const mensagemWhatsApp = encodeURIComponent(
    // Neutro de propósito: o mesmo texto serve para quem clica no card durante o
    // preenchimento e para quem clica no modal depois de enviar a ficha.
    `Olá, ${liderPrimeiroNome}! Sou ${formData.nome_completo || 'um(a) participante'} e estou preenchendo minha ficha de anamnese no ${APP_CONFIG.name}. Identifiquei que possuo algumas condições de saúde que podem ser contraindicações e gostaria de conversar antes de participar de uma cerimônia.`
  );
  const whatsappUrl = `https://wa.me/${whatsappLider}?text=${mensagemWhatsApp}`;

  if (isFetching) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const primeiroNome = formData.nome_completo?.split(' ')[0];

  const renderContraindicacaoModal = () => (
    <ContraindicacaoModal
      open={showContraindicacaoModal}
      onClose={() => {
        setShowContraindicacaoModal(false);
        toast.success('Ficha salva', { description: 'Sua ficha de saúde foi guardada.' });
      }}
      whatsappUrl={whatsappUrl}
      nomeUsuario={formData.nome_completo}
      lider={liderPrimeiroNome}
    />
  );

  // ─────────────────────────────────────────────────────────────
  // Ficha pronta: leitura
  // ─────────────────────────────────────────────────────────────
  if (viewMode === 'view' && existingAnamnese) {
    const condicoesMarcadas = CONDICOES.filter((c) => formData[c.campo]);
    const substancias = [
      formData.tabaco && `Tabaco${formData.tabaco_frequencia ? ` · ${formData.tabaco_frequencia}` : ''}`,
      formData.alcool && `Álcool${formData.alcool_frequencia ? ` · ${formData.alcool_frequencia}` : ''}`,
      formData.cannabis && 'Cannabis',
    ].filter(Boolean) as string[];

    return (
      <>
        {renderContraindicacaoModal()}
        <PageContainer maxWidth="sm">
          <div className="space-y-4 pb-6">
            {/* Cabeçalho da ficha */}
            <header className="flex items-center gap-4">
              <Avatar className="h-16 w-16 shrink-0">
                <AvatarImage src={avatarUrl || undefined} alt="" />
                <AvatarFallback className="bg-primary/10 text-xl font-semibold text-primary">
                  {formData.nome_completo?.charAt(0)?.toUpperCase() || <User className="h-6 w-6" />}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-2xl font-semibold leading-tight text-foreground">
                  {formData.nome_completo || 'Sua ficha'}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ficha de saúde completa
                  {updatedAt &&
                    ` · atualizada em ${new Date(updatedAt).toLocaleDateString('pt-BR', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}`}
                </p>
              </div>
            </header>

            <div className="flex gap-2 print:hidden">
              <Button variant="outline" className="h-11 flex-1 rounded-xl" onClick={() => setViewMode('edit')}>
                <Pencil className="mr-2 h-4 w-4" />
                Atualizar ficha
              </Button>
              <Button variant="ghost" className="h-11 rounded-xl text-muted-foreground" onClick={() => window.print()}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir
              </Button>
            </div>

            {isIncomplete && (
              <div className="rounded-2xl bg-warning-subtle p-4 print:hidden">
                <p className="text-sm font-semibold text-foreground">
                  {!formData.documento_valor && !formData.assinatura
                    ? 'Faltam o documento e a assinatura'
                    : !formData.documento_valor
                      ? 'Falta o número do documento'
                      : 'Falta a sua assinatura'}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground/80">
                  A ficha passou a pedir isso depois que você a preencheu. Leva um minuto.
                </p>
                <Button size="sm" className="mt-3 h-10 rounded-xl" onClick={() => setViewMode('edit')}>
                  Completar agora
                </Button>
              </div>
            )}

            {hasContraindicacoes && (
              <div className="rounded-2xl bg-warning-subtle p-4 print:hidden">
                <p className="text-sm font-semibold text-foreground">Converse com {liderPrimeiroNome} antes da cerimônia</p>
                <p className="mt-1 text-sm leading-relaxed text-foreground/80">
                  Algumas respostas da sua ficha pedem essa conversa. Ela não impede sua participação: serve para
                  cuidar de você.
                </p>
                <Button
                  variant="outline"
                  className="mt-3 h-10 rounded-xl bg-background"
                  onClick={() => window.open(whatsappUrl, '_blank')}
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Falar com {liderPrimeiroNome}
                </Button>
              </div>
            )}

            <SecaoFicha titulo="Seus dados">
              <Linha rotulo="Nome" valor={formData.nome_completo} />
              <Linha rotulo="Nascimento" valor={formatDate(formData.data_nascimento)} />
              <Linha rotulo={formData.documento_tipo?.toUpperCase() || 'Documento'} valor={formData.documento_valor} />
              <Linha rotulo="Telefone" valor={formData.telefone} />
              <Linha
                rotulo="Em caso de emergência"
                valor={[
                  formData.nome_contato_emergencia,
                  formData.parentesco_contato && `(${formData.parentesco_contato})`,
                  formData.contato_emergencia && `· ${formData.contato_emergencia}`,
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
              <Linha rotulo="Como chegou até nós" valor={rotuloComoConheceu(formData.como_conheceu, formData.indicado_por)} />
            </SecaoFicha>

            {(documentoFrenteUrl || documentoVersoUrl) && (
              <SecaoFicha titulo="Fotos do documento">
                <div className="grid grid-cols-2 gap-3 pt-2">
                  {[
                    { url: documentoFrenteUrl, lado: 'Frente' },
                    { url: documentoVersoUrl, lado: 'Verso' },
                  ].map(
                    ({ url, lado }) =>
                      url && (
                        <figure key={lado} className="space-y-1.5">
                          <div className="aspect-[3/2] overflow-hidden rounded-xl border bg-muted">
                            <img src={url} alt={`${lado} do documento`} className="h-full w-full object-cover" />
                          </div>
                          <figcaption className="text-xs text-muted-foreground">{lado}</figcaption>
                        </figure>
                      )
                  )}
                </div>
              </SecaoFicha>
            )}

            <SecaoFicha titulo="Saúde">
              <Linha
                rotulo="Condições"
                valor={
                  formData.sem_doencas || condicoesMarcadas.length === 0
                    ? 'Nenhuma'
                    : condicoesMarcadas
                        .map((c) => {
                          if (c.campo === 'transtorno_psiquiatrico' && formData.transtorno_psiquiatrico_qual)
                            return `${c.rotulo} (${formData.transtorno_psiquiatrico_qual})`;
                          if (c.campo === 'uso_antidepressivos' && formData.tipo_antidepressivo)
                            return `${c.rotulo} (${formData.tipo_antidepressivo})`;
                          return c.rotulo;
                        })
                        .join(', ')
                }
              />
              <Linha rotulo="Outra condição" valor={formData.outras_condicoes} />
              <Linha rotulo="Acompanhamento psicológico" valor={formData.acompanhamento_psicologico ? 'Sim' : 'Não'} />
              <Linha
                rotulo="Família com psicose, bipolaridade ou esquizofrenia"
                valor={formData.historico_familiar_psiquiatrico ? 'Sim' : 'Não'}
              />
              <Linha rotulo="Remédios em uso" valor={formData.uso_medicamentos} />
              <Linha rotulo="Alergias" valor={formData.alergias} />
              <Linha rotulo="Cirurgias recentes" valor={formData.cirurgias_recentes} />
            </SecaoFicha>

            <SecaoFicha titulo="Hábitos">
              <Linha
                rotulo="Substâncias"
                valor={formData.sem_vicios || substancias.length === 0 ? 'Nenhuma' : substancias.join(', ')}
              />
              <Linha rotulo="Outras" valor={formData.outras_substancias} />
            </SecaoFicha>

            <SecaoFicha titulo="Sua caminhada">
              <Linha
                rotulo="Experiência"
                valor={
                  formData.ja_consagrou
                    ? `Já participou${formData.quantas_vezes_consagrou ? ` · ${formData.quantas_vezes_consagrou}` : ''}`
                    : 'Primeira vez'
                }
              />
              {formData.ja_consagrou && <Linha rotulo="Como foi" valor={formData.como_foi_experiencia} />}
              <Linha rotulo="Intenção" valor={formData.intencao} />
              <Linha rotulo="Como está chegando" valor={formData.momento_atual} />
              <Linha rotulo="Restrições alimentares" valor={formData.restricao_alimentar} />
            </SecaoFicha>

            <SecaoFicha titulo="Termos e assinatura">
              {TERMOS.map((t) => (
                <Linha key={t.campo} rotulo={t.titulo} valor={formData[t.campo] ? 'Aceito' : 'Pendente'} />
              ))}
              <Linha rotulo="Uso de imagem" valor={formData.aceite_uso_imagem ? 'Autorizado' : 'Não autorizado'} />
              {formData.assinatura && (
                <div className="mt-3 flex justify-center rounded-xl border bg-white p-3">
                  <img src={formData.assinatura} alt="Sua assinatura" className="max-h-20 object-contain" />
                </div>
              )}
            </SecaoFicha>
          </div>
        </PageContainer>
      </>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Preenchimento por passos
  // ─────────────────────────────────────────────────────────────
  const passoAtual = PASSOS[step - 1];
  const erroDe = (campo: string) => errors[campo] || undefined;
  const borda = (campo: string) => (errors[campo] ? 'border-destructive focus-visible:ring-destructive' : '');

  return (
    <>
      {renderFullScreenSignature()}
      {renderContraindicacaoModal()}
      <PageContainer maxWidth="sm">
        <div className="pb-6">
          <PageHeader
            size="compact"
            title={viewMode === 'edit' ? 'Atualize sua ficha' : 'Sua ficha de saúde'}
            description={
              viewMode === 'edit'
                ? 'Mude só o que mudou. O resto já está preenchido.'
                : primeiroNome
                  ? `${primeiroNome}, são seis passos curtos. O que você escreve aqui fica só com a equipe.`
                  : 'São seis passos curtos. O que você escreve aqui fica só com a equipe.'
            }
          />

          {/* Para quem chega: por que a ficha vem antes de tudo. */}
          {viewMode === 'new' && !existingAnamnese && step === 1 && (
            <section aria-labelledby="ficha-por-que" className="mb-5 rounded-2xl border border-border/70 bg-card p-4">
              <h2 id="ficha-por-que" className="text-sm font-semibold text-foreground">
                Por que a ficha vem antes de tudo
              </h2>
              <ul className="mt-3 space-y-3">
                {[
                  { icon: Heart, text: 'Ela conta à equipe sua saúde e suas intenções, para te acolher com segurança.' },
                  { icon: ShieldCheck, text: 'É confidencial: serve só para cuidar de você.' },
                  { icon: CalendarCheck, text: 'Com ela completa, você pode se inscrever nas cerimônias.' },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <p className="text-sm leading-relaxed text-foreground/85">{text}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Onde a pessoa está */}
          <nav aria-label="Passos da ficha" className="mb-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Passo {step} de {PASSOS.length}
              </p>
              {lastSaved && <p className="text-xs text-muted-foreground">Rascunho guardado neste aparelho</p>}
            </div>
            <ol className="mt-2 grid grid-cols-6 gap-1.5">
              {PASSOS.map((p, i) => {
                const n = i + 1;
                const feito = n < step;
                return (
                  <li key={p.titulo}>
                    <button
                      type="button"
                      disabled={!feito}
                      onClick={() => irPara(n)}
                      aria-current={n === step ? 'step' : undefined}
                      aria-label={feito ? `Voltar para ${p.titulo}` : p.titulo}
                      className="group flex w-full flex-col gap-1.5 py-1.5 text-left disabled:cursor-default"
                    >
                      <span className={cn('h-1.5 w-full rounded-full transition-colors', n <= step ? 'bg-primary' : 'bg-muted')} />
                      <span
                        className={cn(
                          'hidden truncate text-xs sm:block',
                          n === step ? 'font-semibold text-foreground' : 'text-muted-foreground',
                          feito && 'group-hover:text-foreground'
                        )}
                      >
                        {p.titulo}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section
            key={step}
            aria-labelledby="passo-titulo"
            className="animate-fade-in rounded-2xl border border-border/70 bg-card p-4 sm:p-6"
          >
            <h2 id="passo-titulo" className="font-display text-xl font-semibold text-foreground">
              {passoAtual.titulo}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{passoAtual.descricao}</p>

            <div className="mt-6 space-y-8">
              {/* ── Passo 1: Dados ── */}
              {step === 1 && (
                <>
                  <Bloco titulo="Você">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16 shrink-0">
                        <AvatarImage src={avatarUrl || undefined} alt="" />
                        <AvatarFallback className="bg-primary/10 text-xl text-primary">
                          {formData.nome_completo?.charAt(0)?.toUpperCase() || <User className="h-6 w-6" />}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          Sua foto <span className="font-normal text-muted-foreground">(opcional)</span>
                        </p>
                        <p className="text-xs text-muted-foreground">Aparece nas suas partilhas.</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-2 h-9 rounded-xl"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploadingAvatar}
                        >
                          {isUploadingAvatar ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Camera className="mr-2 h-4 w-4" />
                          )}
                          {avatarUrl ? 'Trocar foto' : 'Escolher foto'}
                        </Button>
                      </div>
                      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                    </div>

                    <Campo id="nome" rotulo="Nome completo" erro={erroDe('nome_completo')}>
                      <Input
                        id="nome"
                        value={formData.nome_completo}
                        onChange={(e) => updateField('nome_completo', e.target.value)}
                        placeholder="Como está no documento"
                        autoComplete="name"
                        className={borda('nome_completo')}
                      />
                    </Campo>
                    <Campo id="nascimento" rotulo="Data de nascimento" erro={erroDe('data_nascimento')}>
                      <Input
                        id="nascimento"
                        type="date"
                        value={formData.data_nascimento}
                        onChange={(e) => updateField('data_nascimento', e.target.value)}
                        autoComplete="bday"
                        className={borda('data_nascimento')}
                      />
                    </Campo>
                  </Bloco>

                  <Bloco titulo="Documento" descricao="Para confirmar quem está participando.">
                    <Escolha
                      rotulo="Tipo de documento"
                      valor={formData.documento_tipo}
                      onEscolher={(v) => updateField('documento_tipo', v as 'cpf' | 'rg')}
                      opcoes={[
                        { valor: 'cpf', rotulo: 'CPF' },
                        { valor: 'rg', rotulo: 'RG' },
                      ]}
                    />
                    <Campo
                      id="documento_valor"
                      rotulo={`Número do ${formData.documento_tipo?.toUpperCase()}`}
                      erro={erroDe('documento_valor')}
                    >
                      <Input
                        id="documento_valor"
                        inputMode="numeric"
                        value={formData.documento_valor}
                        onChange={(e) => updateField('documento_valor', e.target.value)}
                        placeholder={formData.documento_tipo === 'cpf' ? '000.000.000-00' : 'Só os números'}
                        className={borda('documento_valor')}
                      />
                    </Campo>
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-foreground">
                        Foto do documento <span className="font-normal text-muted-foreground">(opcional)</span>
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Agiliza a conferência no dia. {formData.documento_tipo === 'rg' ? 'Frente e verso.' : 'Só a frente basta.'}
                      </p>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <FotoDocumento
                          lado="Frente"
                          url={documentoFrenteUrl}
                          enviando={isUploadingDocFrente}
                          onCamera={() => docFrenteCameraRef.current?.click()}
                          onGaleria={() => docFrenteInputRef.current?.click()}
                          onRemover={() => setDocumentoFrenteUrl(null)}
                        />
                        <FotoDocumento
                          lado="Verso"
                          url={documentoVersoUrl}
                          enviando={isUploadingDocVerso}
                          onCamera={() => docVersoCameraRef.current?.click()}
                          onGaleria={() => docVersoInputRef.current?.click()}
                          onRemover={() => setDocumentoVersoUrl(null)}
                        />
                      </div>
                      <input ref={docFrenteCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleDocumentUpload(e, 'frente')} />
                      <input ref={docFrenteInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleDocumentUpload(e, 'frente')} />
                      <input ref={docVersoCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleDocumentUpload(e, 'verso')} />
                      <input ref={docVersoInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleDocumentUpload(e, 'verso')} />
                    </div>
                  </Bloco>

                  <Bloco titulo="Contato">
                    <Campo id="telefone" rotulo="Seu telefone (WhatsApp)" erro={erroDe('telefone')}>
                      <Input
                        id="telefone"
                        type="tel"
                        inputMode="tel"
                        value={formData.telefone}
                        onChange={(e) => updateField('telefone', e.target.value)}
                        placeholder="(00) 00000-0000"
                        autoComplete="tel"
                        className={borda('telefone')}
                      />
                    </Campo>
                  </Bloco>

                  <Bloco
                    titulo="Em caso de emergência"
                    descricao="Quem a equipe deve chamar se você precisar de ajuda durante ou depois da cerimônia."
                  >
                    <Campo id="nome_contato_emergencia" rotulo="Nome" erro={erroDe('nome_contato_emergencia')}>
                      <Input
                        id="nome_contato_emergencia"
                        value={formData.nome_contato_emergencia}
                        onChange={(e) => updateField('nome_contato_emergencia', e.target.value)}
                        placeholder="Nome da pessoa"
                        className={borda('nome_contato_emergencia')}
                      />
                    </Campo>
                    <Campo id="emergencia" rotulo="Telefone" erro={erroDe('contato_emergencia')}>
                      <Input
                        id="emergencia"
                        type="tel"
                        inputMode="tel"
                        value={formData.contato_emergencia}
                        onChange={(e) => updateField('contato_emergencia', e.target.value)}
                        placeholder="(00) 00000-0000"
                        className={borda('contato_emergencia')}
                      />
                    </Campo>
                    <Campo id="parentesco" rotulo="Quem é essa pessoa para você" opcional>
                      <Input
                        id="parentesco"
                        value={formData.parentesco_contato}
                        onChange={(e) => updateField('parentesco_contato', e.target.value)}
                        placeholder="Mãe, cônjuge, amiga..."
                      />
                    </Campo>
                  </Bloco>

                  <Bloco titulo="Como chegou até nós">
                    <Campo id="como_conheceu" rotulo="Como conheceu o templo" erro={erroDe('como_conheceu')}>
                      <select
                        id="como_conheceu"
                        value={formData.como_conheceu}
                        onChange={(e) => updateField('como_conheceu', e.target.value)}
                        className={cn(
                          'h-12 w-full rounded-xl border bg-background px-3 text-base md:h-10 md:text-sm',
                          'focus:outline-none focus:ring-2 focus:ring-ring',
                          errors.como_conheceu ? 'border-destructive' : 'border-input'
                        )}
                      >
                        <option value="">Escolha uma opção</option>
                        {COMO_CONHECEU.map((o) => (
                          <option key={o.valor} value={o.valor}>
                            {o.rotulo}
                          </option>
                        ))}
                      </select>
                    </Campo>
                    {formData.como_conheceu === 'indicacao' && (
                      <Campo id="indicado_por" rotulo="Quem indicou" opcional>
                        <Input
                          id="indicado_por"
                          value={formData.indicado_por}
                          onChange={(e) => updateField('indicado_por', e.target.value)}
                          placeholder="Nome de quem indicou"
                        />
                      </Campo>
                    )}
                  </Bloco>
                </>
              )}

              {/* ── Passo 2: Saúde ── */}
              {step === 2 && (
                <>
                  {/* Aparece no instante em que a pessoa é honesta sobre a própria
                      saúde: é aviso, não recusa, e o caminho para a conversa está
                      aqui mesmo. Um aviso que só manda "procure o facilitador"
                      ensina a desmarcar e mentir. */}
                  {hasContraindicacoes && (
                    <div className="rounded-2xl bg-warning-subtle p-4">
                      <p className="text-sm font-semibold text-foreground">Vamos conversar antes</p>
                      <p className="mt-1 text-sm leading-relaxed text-foreground/80">
                        Algumas respostas pedem uma avaliação antes da consagração. Isso não impede sua participação:
                        quem decide é {liderPrimeiroNome}, junto com você. Continue respondendo com sinceridade.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-3 h-10 w-full rounded-xl bg-background"
                        onClick={() => window.open(whatsappUrl, '_blank')}
                      >
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Falar com {liderPrimeiroNome} agora
                      </Button>
                    </div>
                  )}

                  <Bloco
                    titulo="Você tem alguma destas condições?"
                    descricao="Marque todas que se aplicam, mesmo que estejam controladas com remédio."
                  >
                    <div className="space-y-2" role="group" aria-label="Condições de saúde">
                      {CONDICOES.map((c) => (
                        <Marcavel
                          key={c.campo}
                          marcado={formData[c.campo] as boolean}
                          rotulo={c.rotulo}
                          descricao={c.descricao}
                          aviso={c.conversar ? `Pede uma conversa com ${liderPrimeiroNome} antes.` : undefined}
                          onAlternar={() => {
                            const marcado = !(formData[c.campo] as boolean);
                            updateMultipleFields({ [c.campo]: marcado, ...(marcado ? { sem_doencas: false } : {}) });
                            if (errors.saude) setErrors((e) => ({ ...e, saude: '' }));
                          }}
                        >
                          {c.campo === 'transtorno_psiquiatrico' ? (
                            <Campo id="transtorno_qual" rotulo="Qual diagnóstico?" opcional>
                              <Input
                                id="transtorno_qual"
                                value={formData.transtorno_psiquiatrico_qual}
                                onChange={(e) => updateField('transtorno_psiquiatrico_qual', e.target.value)}
                                placeholder="Ex.: transtorno bipolar, síndrome do pânico"
                              />
                            </Campo>
                          ) : c.campo === 'uso_antidepressivos' ? (
                            <Campo id="tipo_antidepressivo" rotulo="Qual remédio e a dose?" opcional>
                              <Input
                                id="tipo_antidepressivo"
                                value={formData.tipo_antidepressivo}
                                onChange={(e) => updateField('tipo_antidepressivo', e.target.value)}
                                placeholder="Ex.: sertralina 50 mg"
                              />
                            </Campo>
                          ) : null}
                        </Marcavel>
                      ))}
                      <Marcavel
                        marcado={formData.sem_doencas}
                        rotulo="Nenhuma destas se aplica a mim"
                        onAlternar={() => {
                          if (!formData.sem_doencas) {
                            updateMultipleFields({
                              sem_doencas: true,
                              ...Object.fromEntries(CONDICOES.map((c) => [c.campo, false])),
                            });
                          } else {
                            updateField('sem_doencas', false);
                          }
                          if (errors.saude) setErrors((e) => ({ ...e, saude: '' }));
                        }}
                      />
                    </div>
                    {errors.saude && (
                      <p role="alert" className="text-sm font-medium text-destructive-ink">
                        {errors.saude}
                      </p>
                    )}
                    <Campo
                      id="outras_condicoes"
                      rotulo="Outra condição de saúde"
                      opcional
                      dica="Algo que não está na lista: tireoide, enxaqueca, labirintite, uma doença crônica..."
                    >
                      <Textarea
                        id="outras_condicoes"
                        value={formData.outras_condicoes}
                        onChange={(e) => updateField('outras_condicoes', e.target.value)}
                        className="min-h-[80px]"
                      />
                    </Campo>
                  </Bloco>

                  <Bloco titulo="Saúde emocional" descricao="Marque só se for verdade para você.">
                    <div className="space-y-2">
                      <Marcavel
                        marcado={formData.acompanhamento_psicologico}
                        rotulo="Faço acompanhamento com psicólogo ou psiquiatra"
                        onAlternar={() => updateField('acompanhamento_psicologico', !formData.acompanhamento_psicologico)}
                      />
                      <Marcavel
                        marcado={formData.historico_familiar_psiquiatrico}
                        rotulo="Tenho alguém na família com esquizofrenia, transtorno bipolar ou que já teve psicose"
                        descricao="Parentes de sangue: pais, irmãos, avós ou tios."
                        onAlternar={() =>
                          updateField('historico_familiar_psiquiatrico', !formData.historico_familiar_psiquiatrico)
                        }
                      />
                    </div>
                  </Bloco>

                  <Bloco titulo="Remédios, alergias e cirurgias">
                    <Campo
                      id="medicamentos"
                      rotulo="Remédios que você toma"
                      opcional
                      dica="Escreva o nome de cada um, inclusive os de uso contínuo e os para dormir. Se não toma nenhum, deixe em branco."
                    >
                      <Textarea
                        id="medicamentos"
                        value={formData.uso_medicamentos}
                        onChange={(e) => updateField('uso_medicamentos', e.target.value)}
                        className="min-h-[80px]"
                      />
                    </Campo>
                    <Campo id="alergias" rotulo="Alergias" opcional>
                      <Input
                        id="alergias"
                        value={formData.alergias}
                        onChange={(e) => updateField('alergias', e.target.value)}
                        placeholder="A remédio, alimento ou outra"
                      />
                    </Campo>
                    <Campo id="cirurgias" rotulo="Cirurgia nos últimos 6 meses" opcional>
                      <Input
                        id="cirurgias"
                        value={formData.cirurgias_recentes}
                        onChange={(e) => updateField('cirurgias_recentes', e.target.value)}
                        placeholder="Qual e quando"
                      />
                    </Campo>
                  </Bloco>
                </>
              )}

              {/* ── Passo 3: Hábitos ── */}
              {step === 3 && (
                <Bloco titulo="Você usa alguma destas?" descricao="Não há julgamento aqui. Algumas substâncias interagem com a medicina.">
                  <div className="space-y-2" role="group" aria-label="Substâncias">
                    <Marcavel
                      marcado={formData.tabaco}
                      rotulo="Tabaco"
                      descricao="Cigarro, palheiro, narguilé ou vape"
                      onAlternar={() =>
                        updateMultipleFields(
                          formData.tabaco ? { tabaco: false, tabaco_frequencia: '' } : { tabaco: true, sem_vicios: false }
                        )
                      }
                    >
                      <Frequencia
                        id="tabaco_frequencia"
                        rotulo="Com que frequência?"
                        opcoes={['De vez em quando', 'Toda semana', 'Todo dia']}
                        valor={formData.tabaco_frequencia ?? ''}
                        onMudar={(v) => updateField('tabaco_frequencia', v)}
                      />
                    </Marcavel>
                    <Marcavel
                      marcado={formData.alcool}
                      rotulo="Bebida alcoólica"
                      onAlternar={() =>
                        updateMultipleFields(
                          formData.alcool ? { alcool: false, alcool_frequencia: '' } : { alcool: true, sem_vicios: false }
                        )
                      }
                    >
                      <Frequencia
                        id="alcool_frequencia"
                        rotulo="Com que frequência?"
                        opcoes={['Raramente', 'Socialmente', 'Toda semana', 'Todo dia']}
                        valor={formData.alcool_frequencia ?? ''}
                        onMudar={(v) => updateField('alcool_frequencia', v)}
                      />
                    </Marcavel>
                    <Marcavel
                      marcado={formData.cannabis}
                      rotulo="Cannabis"
                      descricao="Maconha, de qualquer forma"
                      onAlternar={() =>
                        updateMultipleFields(formData.cannabis ? { cannabis: false } : { cannabis: true, sem_vicios: false })
                      }
                    />
                    <Marcavel
                      marcado={formData.sem_vicios}
                      rotulo="Não uso nenhuma"
                      onAlternar={() =>
                        updateMultipleFields(
                          formData.sem_vicios
                            ? { sem_vicios: false }
                            : {
                                sem_vicios: true,
                                tabaco: false,
                                alcool: false,
                                cannabis: false,
                                tabaco_frequencia: '',
                                alcool_frequencia: '',
                              }
                        )
                      }
                    />
                  </div>
                  <Campo
                    id="outras"
                    rotulo="Outras substâncias"
                    opcional
                    dica="Qualquer outra que você usou nos últimos meses, inclusive remédio sem receita."
                  >
                    <Textarea
                      id="outras"
                      value={formData.outras_substancias}
                      onChange={(e) => updateField('outras_substancias', e.target.value)}
                      className="min-h-[80px]"
                    />
                  </Campo>
                </Bloco>
              )}

              {/* ── Passo 4: Sua caminhada ── */}
              {step === 4 && (
                <>
                  <Bloco titulo="Você já participou de cerimônias?" descricao="Com Ayahuasca ou outras medicinas da floresta.">
                    <Escolha
                      rotulo="Experiência com cerimônias"
                      valor={formData.ja_consagrou ? 'sim' : 'nao'}
                      onEscolher={(v) =>
                        updateMultipleFields(
                          v === 'sim'
                            ? { ja_consagrou: true }
                            : { ja_consagrou: false, quantas_vezes_consagrou: '', como_foi_experiencia: '' }
                        )
                      }
                      opcoes={[
                        { valor: 'nao', rotulo: 'É a primeira vez' },
                        { valor: 'sim', rotulo: 'Já participei' },
                      ]}
                    />
                    {formData.ja_consagrou ? (
                      <>
                        <Campo id="quantas_vezes" rotulo="Mais ou menos quantas vezes?" opcional>
                          <Input
                            id="quantas_vezes"
                            value={formData.quantas_vezes_consagrou}
                            onChange={(e) => updateField('quantas_vezes_consagrou', e.target.value)}
                            placeholder="Ex.: umas 5 vezes"
                          />
                        </Campo>
                        <Campo
                          id="experiencia"
                          rotulo="Como foram?"
                          opcional
                          dica="Se houve algum momento difícil, conte. Ajuda a equipe a estar por perto."
                        >
                          <Textarea
                            id="experiencia"
                            value={formData.como_foi_experiencia}
                            onChange={(e) => updateField('como_foi_experiencia', e.target.value)}
                            className="min-h-[80px]"
                          />
                        </Campo>
                      </>
                    ) : (
                      <p className="rounded-xl bg-muted/60 p-3 text-sm leading-relaxed text-foreground/80">
                        Você vai receber todas as orientações antes da cerimônia. Ninguém espera que você já saiba como funciona.
                      </p>
                    )}
                  </Bloco>

                  <Bloco titulo="O que te traz">
                    <Campo
                      id="intencao"
                      rotulo="Qual é a sua intenção?"
                      dica="O que você busca, o que te motivou a vir. Pode ser simples."
                      erro={erroDe('intencao')}
                    >
                      <Textarea
                        id="intencao"
                        value={formData.intencao}
                        onChange={(e) => updateField('intencao', e.target.value)}
                        className={cn('min-h-[110px]', borda('intencao'))}
                      />
                    </Campo>
                    <Campo
                      id="momento_atual"
                      rotulo="Como você está chegando?"
                      opcional
                      dica="Se está vivendo algo pesado agora, como luto, separação ou uma fase difícil, contar ajuda a equipe a te acolher."
                    >
                      <Textarea
                        id="momento_atual"
                        value={formData.momento_atual}
                        onChange={(e) => updateField('momento_atual', e.target.value)}
                        className="min-h-[80px]"
                      />
                    </Campo>
                  </Bloco>

                  <Bloco titulo="Alimentação">
                    <Campo
                      id="restricao_alimentar"
                      rotulo="Restrição alimentar"
                      opcional
                      dica="Para a partilha de alimentos depois da cerimônia."
                    >
                      <Input
                        id="restricao_alimentar"
                        value={formData.restricao_alimentar}
                        onChange={(e) => updateField('restricao_alimentar', e.target.value)}
                        placeholder="Vegana, sem lactose, sem glúten..."
                      />
                    </Campo>
                  </Bloco>
                </>
              )}

              {/* ── Passo 5: Termos ── */}
              {step === 5 && (
                <>
                  <div className="rounded-2xl bg-muted/60 p-4">
                    <p className="text-sm font-semibold text-foreground">Quando a Ayahuasca pede cuidado</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-foreground/80">
                      <li>Gestantes e lactantes não devem participar</li>
                      <li>Transtornos psiquiátricos graves requerem consulta prévia</li>
                      <li>Antidepressivos ISRS são contraindicados com Ayahuasca</li>
                      <li>Problemas cardíacos graves podem representar riscos</li>
                      <li>Histórico de convulsões requer avaliação especial</li>
                    </ul>
                  </div>

                  <Bloco titulo="Seus compromissos" descricao="Leia cada um. Os quatro são necessários para participar.">
                    <div className="space-y-2">
                      {TERMOS.map((t) => (
                        <Marcavel
                          key={t.campo}
                          marcado={formData[t.campo] as boolean}
                          rotulo={t.titulo}
                          descricao={t.texto}
                          onAlternar={() => updateField(t.campo, !(formData[t.campo] as boolean))}
                        />
                      ))}
                    </div>
                  </Bloco>

                  <Bloco titulo="Uso de imagem" descricao="Opcional. Sem a sua autorização, sua imagem não é usada.">
                    <Marcavel
                      marcado={formData.aceite_uso_imagem}
                      rotulo="Autorizo o uso da minha imagem"
                      descricao={`Em fotos e vídeos nas redes e materiais da ${APP_CONFIG.name}. Posso pedir para retirar a qualquer momento.`}
                      onAlternar={() => updateField('aceite_uso_imagem', !formData.aceite_uso_imagem)}
                    />
                  </Bloco>
                </>
              )}

              {/* ── Passo 6: Assinatura ── */}
              {step === 6 && (
                <>
                  <Bloco titulo="Confira seus dados">
                    <dl className="rounded-xl border border-border/70 px-3">
                      <Linha rotulo="Nome" valor={formData.nome_completo} />
                      <Linha rotulo={formData.documento_tipo?.toUpperCase() || 'Documento'} valor={formData.documento_valor} />
                      <Linha rotulo="Nascimento" valor={formatDate(formData.data_nascimento)} />
                      <Linha rotulo="Telefone" valor={formData.telefone} />
                      <Linha
                        rotulo="Emergência"
                        valor={[formData.nome_contato_emergencia, formData.contato_emergencia].filter(Boolean).join(' · ')}
                      />
                    </dl>
                    <Button type="button" variant="ghost" size="sm" className="h-9 rounded-xl" onClick={() => irPara(1)}>
                      <Pencil className="mr-2 h-3.5 w-3.5" />
                      Corrigir dados
                    </Button>
                  </Bloco>

                  <Bloco titulo="Assinatura">
                    {!formData.assinatura ? (
                      <button
                        type="button"
                        onClick={() => setIsFullScreenSignature(true)}
                        className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 text-primary transition-colors hover:bg-primary/10"
                      >
                        <PenLine className="h-6 w-6" aria-hidden="true" />
                        <span className="text-base font-semibold">Assinar</span>
                        <span className="text-xs text-muted-foreground">A tela gira na horizontal para dar espaço</span>
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex justify-center rounded-2xl border border-border bg-white p-4">
                          <img src={formData.assinatura} alt="Sua assinatura" className="max-h-28 object-contain" />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 flex-1 rounded-xl"
                            onClick={() => setIsFullScreenSignature(true)}
                          >
                            <RotateCcw className="mr-2 h-4 w-4" />
                            Assinar de novo
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-10 rounded-xl text-muted-foreground"
                            onClick={() => updateField('assinatura', '')}
                          >
                            Apagar
                          </Button>
                        </div>
                      </div>
                    )}
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Ao assinar, você confirma que as informações são verdadeiras e que leu os compromissos que aceitou.
                    </p>
                  </Bloco>
                </>
              )}
            </div>
          </section>

          {/* Navegação */}
          <div className="mt-4 flex gap-3">
            {step > 1 ? (
              <Button variant="outline" className="h-12 flex-1 rounded-xl" onClick={() => irPara(step - 1)}>
                <ChevronLeft className="mr-1 h-4 w-4" />
                Voltar
              </Button>
            ) : viewMode === 'edit' ? (
              <Button variant="outline" className="h-12 flex-1 rounded-xl" onClick={() => setViewMode('view')}>
                Cancelar
              </Button>
            ) : null}
            {step < PASSOS.length ? (
              <Button className="h-12 flex-[2] rounded-xl" onClick={nextStep}>
                Continuar
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button className="h-12 flex-[2] rounded-xl" onClick={handleSubmit} disabled={isLoading || !formData.assinatura}>
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : existingAnamnese ? (
                  'Salvar alterações'
                ) : (
                  'Enviar ficha'
                )}
              </Button>
            )}
          </div>
        </div>
      </PageContainer>
    </>
  );
};

// ─────────────────────────────────────────────────────────────
// Conteúdo
// ─────────────────────────────────────────────────────────────

const PASSOS = [
  { titulo: 'Dados', descricao: 'Quem é você e quem chamar se precisar.' },
  { titulo: 'Saúde', descricao: 'A medicina age no corpo inteiro. Responda com sinceridade: isto fica só com a equipe.' },
  { titulo: 'Hábitos', descricao: 'O que você usa no dia a dia.' },
  { titulo: 'Caminhada', descricao: 'Sua experiência e o que te traz até aqui.' },
  { titulo: 'Termos', descricao: 'Compromissos reais, que existem para proteger você.' },
  { titulo: 'Assinatura', descricao: 'Confira e assine.' },
] as const;

type CampoBooleano = {
  [K in keyof AnamneseFormData]: AnamneseFormData[K] extends boolean ? K : never;
}[keyof AnamneseFormData];

/** `conversar`: marcar pede conversa com o líder antes da cerimônia (mesma
 *  regra de `hasContraindicacoes`). */
const CONDICOES: { campo: CampoBooleano; rotulo: string; descricao?: string; conversar?: boolean }[] = [
  { campo: 'pressao_alta', rotulo: 'Pressão alta', descricao: 'Hipertensão', conversar: true },
  { campo: 'problemas_cardiacos', rotulo: 'Problema no coração', descricao: 'Arritmia, sopro, infarto ou outro', conversar: true },
  { campo: 'historico_convulsivo', rotulo: 'Convulsão ou epilepsia', descricao: 'Agora ou em algum momento da vida', conversar: true },
  { campo: 'diabetes', rotulo: 'Diabetes' },
  { campo: 'problemas_respiratorios', rotulo: 'Problema respiratório', descricao: 'Asma, bronquite ou outro' },
  { campo: 'problemas_renais', rotulo: 'Problema nos rins' },
  { campo: 'problemas_hepaticos', rotulo: 'Problema no fígado' },
  { campo: 'transtorno_psiquiatrico', rotulo: 'Transtorno psiquiátrico', descricao: 'Com diagnóstico, agora ou no passado', conversar: true },
  { campo: 'uso_antidepressivos', rotulo: 'Tomo antidepressivo', conversar: true },
  { campo: 'gestante_lactante', rotulo: 'Estou grávida ou amamentando', conversar: true },
];

const TERMOS: { campo: CampoBooleano; titulo: string; texto: string }[] = [
  {
    campo: 'aceite_contraindicacoes',
    titulo: 'Li os cuidados acima',
    texto: 'Se algum deles vale para mim, converso com o facilitador antes da cerimônia.',
  },
  {
    campo: 'aceite_livre_vontade',
    titulo: 'Venho por vontade própria',
    texto: 'Sei que é uma prática espiritual com uso de medicinas sagradas e escolho participar.',
  },
  {
    campo: 'aceite_termo_responsabilidade',
    titulo: 'Sigo as orientações',
    texto: 'Aceito o termo de responsabilidade e sigo o que o facilitador orientar durante toda a cerimônia.',
  },
  {
    campo: 'aceite_permanencia',
    titulo: 'Fico até estar bem',
    texto: 'Só saio do templo quando estiver em plenas condições físicas e mentais, respeitando o tempo da integração.',
  },
];

const COMO_CONHECEU = [
  { valor: 'indicacao', rotulo: 'Indicação de alguém' },
  { valor: 'instagram', rotulo: 'Instagram' },
  { valor: 'facebook', rotulo: 'Facebook' },
  { valor: 'google', rotulo: 'Pesquisa no Google' },
  { valor: 'youtube', rotulo: 'YouTube' },
  { valor: 'evento', rotulo: 'Evento ou palestra' },
  { valor: 'outro', rotulo: 'Outro' },
];

const rotuloComoConheceu = (valor: string, indicadoPor?: string) => {
  if (valor === 'indicacao') return `Indicação${indicadoPor ? ` de ${indicadoPor}` : ''}`;
  return COMO_CONHECEU.find((o) => o.valor === valor)?.rotulo ?? valor;
};

const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
};

// ─────────────────────────────────────────────────────────────
// Peças
// ─────────────────────────────────────────────────────────────

const Bloco = ({ titulo, descricao, children }: { titulo: string; descricao?: string; children: React.ReactNode }) => (
  <section className="space-y-4">
    <div>
      <h3 className="text-base font-semibold text-foreground">{titulo}</h3>
      {descricao && <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{descricao}</p>}
    </div>
    {children}
  </section>
);

const Campo = ({
  id,
  rotulo,
  opcional,
  dica,
  erro,
  children,
}: {
  id: string;
  rotulo: string;
  opcional?: boolean;
  dica?: string;
  erro?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id} className={cn('text-sm font-medium', erro ? 'text-destructive-ink' : 'text-foreground')}>
      {rotulo}
      {opcional && <span className="ml-1 font-normal text-muted-foreground">(opcional)</span>}
    </Label>
    {dica && <p className="text-xs leading-relaxed text-muted-foreground">{dica}</p>}
    {children}
    {erro && (
      <p role="alert" className="text-xs font-medium text-destructive-ink">
        {erro}
      </p>
    )}
  </div>
);

/** Uma linha que se marca e desmarca. Quando marcada, mostra as perguntas
 *  que dependem dela logo abaixo, no mesmo cartão. */
const Marcavel = ({
  marcado,
  rotulo,
  descricao,
  aviso,
  onAlternar,
  children,
}: {
  marcado: boolean;
  rotulo: string;
  descricao?: string;
  aviso?: string;
  onAlternar: () => void;
  children?: React.ReactNode;
}) => (
  <div
    className={cn(
      'overflow-hidden rounded-xl border transition-colors',
      marcado ? 'border-primary/50 bg-primary/5' : 'border-border bg-background'
    )}
  >
    <button
      type="button"
      role="checkbox"
      aria-checked={marcado}
      onClick={onAlternar}
      className="flex min-h-[52px] w-full items-start gap-3 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span
        aria-hidden="true"
        className={cn(
          // 5px fixo: o raio do app (10px) deixava a caixa de 20px redonda,
          // com cara de opção única.
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors',
          marcado ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50 bg-background'
        )}
      >
        {marcado && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-snug text-foreground">{rotulo}</span>
        {descricao && <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{descricao}</span>}
        {marcado && aviso && <span className="mt-1 block text-xs font-medium text-warning">{aviso}</span>}
      </span>
    </button>
    {marcado && children && <div className="space-y-3 border-t border-primary/15 px-3.5 pb-3.5 pt-3">{children}</div>}
  </div>
);

const Escolha = ({
  rotulo,
  valor,
  opcoes,
  onEscolher,
}: {
  rotulo: string;
  valor: string;
  opcoes: { valor: string; rotulo: string }[];
  onEscolher: (valor: string) => void;
}) => (
  <div role="radiogroup" aria-label={rotulo} className="grid grid-cols-2 gap-2">
    {opcoes.map((o) => {
      const ativo = valor === o.valor;
      return (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={ativo}
          onClick={() => onEscolher(o.valor)}
          className={cn(
            'h-12 rounded-xl border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            ativo ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border bg-background font-medium text-foreground/80'
          )}
        >
          {o.rotulo}
        </button>
      );
    })}
  </div>
);

/** Atalhos de frequência mais um campo livre para quem quer escrever do seu jeito. */
const Frequencia = ({
  id,
  rotulo,
  opcoes,
  valor,
  onMudar,
}: {
  id: string;
  rotulo: string;
  opcoes: string[];
  valor: string;
  onMudar: (valor: string) => void;
}) => (
  <div className="space-y-2">
    <Label htmlFor={id} className="text-sm font-medium text-foreground">
      {rotulo}
    </Label>
    <div className="flex flex-wrap gap-2">
      {opcoes.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={valor === o}
          onClick={() => onMudar(valor === o ? '' : o)}
          className={cn(
            'h-9 rounded-full border px-3.5 text-sm transition-colors',
            valor === o ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-border bg-background text-foreground/80'
          )}
        >
          {o}
        </button>
      ))}
    </div>
    <Input id={id} value={valor} onChange={(e) => onMudar(e.target.value)} placeholder="Ou escreva do seu jeito" />
  </div>
);

const FotoDocumento = ({
  lado,
  url,
  enviando,
  onCamera,
  onGaleria,
  onRemover,
}: {
  lado: string;
  url: string | null;
  enviando: boolean;
  onCamera: () => void;
  onGaleria: () => void;
  onRemover: () => void;
}) => (
  <div className="space-y-1.5">
    <p className="text-xs font-medium text-muted-foreground">{lado}</p>
    <div className="relative flex aspect-[3/2] items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/40">
      {url ? (
        <>
          <img src={url} alt={`${lado} do documento`} className="h-full w-full object-cover" />
          <button
            type="button"
            aria-label={`Tirar a foto da ${lado.toLowerCase()}`}
            onClick={onRemover}
            className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-background/95 shadow-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </>
      ) : enviando ? (
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Enviando" />
      ) : (
        <div className="flex w-full flex-col gap-1.5 p-2">
          <button
            type="button"
            onClick={onCamera}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-background text-xs font-medium text-foreground shadow-sm"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            Câmera
          </button>
          <button
            type="button"
            onClick={onGaleria}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-background text-xs font-medium text-foreground shadow-sm"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Galeria
          </button>
        </div>
      )}
    </div>
  </div>
);

const SecaoFicha = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-border/70 bg-card px-4 py-3 sm:px-5">
    <h2 className="pb-1 pt-1 text-base font-semibold text-foreground">{titulo}</h2>
    <dl>{children}</dl>
  </section>
);

/** Linha de leitura. Sem valor, não aparece: uma ficha cheia de traços
 *  esconde o que importa. */
const Linha = ({ rotulo, valor }: { rotulo: string; valor?: string | null }) =>
  valor ? (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-border/60 py-2.5 last:border-0">
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="break-words text-sm font-medium text-foreground">{valor}</dd>
    </div>
  ) : null;

// Aviso depois de salvar, quando há contraindicação
const ContraindicacaoModal = ({
  open,
  onClose,
  whatsappUrl,
  nomeUsuario,
  lider,
}: {
  open: boolean;
  onClose: () => void;
  whatsappUrl: string;
  nomeUsuario: string;
  lider: string;
}) => (
  <Dialog open={open} onOpenChange={onClose}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Sua ficha foi salva</DialogTitle>
        <DialogDescription className="pt-1 text-left">
          {nomeUsuario?.split(' ')[0] || 'Olá'}, algumas respostas pedem uma conversa com {lider} antes de você se
          inscrever numa cerimônia.
        </DialogDescription>
      </DialogHeader>
      <p className="text-sm leading-relaxed text-muted-foreground">
        A conversa não impede sua participação. Ela serve para {lider} entender sua situação e cuidar da sua segurança.
      </p>
      <DialogFooter className="flex-col gap-2 sm:flex-row">
        <Button variant="outline" className="h-11 rounded-xl" onClick={onClose}>
          Depois
        </Button>
        <Button className="h-11 rounded-xl" onClick={() => window.open(whatsappUrl, '_blank')}>
          <MessageCircle className="mr-2 h-4 w-4" />
          Falar com {lider}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default Anamnese;
