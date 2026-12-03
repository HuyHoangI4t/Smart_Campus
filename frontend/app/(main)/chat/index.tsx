import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Animated,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Linking,
  Keyboard,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useTheme } from "../../../src/context/ThemeContext";
import { NavHeader } from "../../../src/components/NavHeader";
import { GlassView } from "../../../src/components/GlassView";
import { GlassTokens } from "../../../src/constants/glassStyles";
import {
  apiAskChatbot,
  apiGetChatSuggestions,
  ChatMessage,
  ChatSuggestion,
  ChatAction,
  ChatArticleCard,
} from "../../../src/services/api/chatApi";
import { getNewsImageUrl } from "../../../src/services/api";
import {
  ChatMessageItem,
  ChatWelcomeView,
  ChatTypingDots,
  ChatInputBar,
  ChatBotAvatar,
  useStudentChatContext,
} from "../../../src/features/chat";

export default function ChatBotScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const flatListRef = useRef<FlatList>(null);
  const studentContext = useStudentChatContext();

  const [inputMessage, setInputMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<ChatSuggestion[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const keyboardOffset = useRef(new Animated.Value(0)).current;
  const lastKeyboardHeight = useRef(290);
  const isKeyboardShowing = useRef(false);

  const handleInputFocus = useCallback(() => {
    if (Platform.OS === "android") {
      isKeyboardShowing.current = true;
      Animated.timing(keyboardOffset, {
        toValue: lastKeyboardHeight.current,
        duration: 180,
        useNativeDriver: false,
      }).start();
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [keyboardOffset]);

  const handleInputBlur = useCallback(() => {
    if (Platform.OS === "android") {
      isKeyboardShowing.current = false;
      Animated.timing(keyboardOffset, {
        toValue: 0,
        duration: 120,
        useNativeDriver: false,
      }).start();
    }
  }, [keyboardOffset]);

  useEffect(() => {
    apiGetChatSuggestions().then(setSuggestions).catch(() => {});

    if (Platform.OS === "android") {
      const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
        const height = e?.endCoordinates?.height || 0;
        if (height > 0) {
          lastKeyboardHeight.current = height;
        }
        isKeyboardShowing.current = true;
        Animated.timing(keyboardOffset, {
          toValue: height || lastKeyboardHeight.current,
          duration: 100,
          useNativeDriver: false,
        }).start();
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 60);
      });

      const hideSub = Keyboard.addListener("keyboardDidHide", () => {
        isKeyboardShowing.current = false;
        Animated.timing(keyboardOffset, {
          toValue: 0,
          duration: 100,
          useNativeDriver: false,
        }).start();
      });

      return () => {
        showSub.remove();
        hideSub.remove();
      };
    } else {
      const showSub = Keyboard.addListener("keyboardWillShow", () => {
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 120);
      });
      return () => showSub.remove();
    }
  }, [keyboardOffset]);

  const handleExecuteAction = useCallback(
    (action?: ChatAction) => {
      if (!action || action.type === "NONE") return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

      switch (action.type) {
        case "OPEN_MAP_3D":
          router.push({
            pathname: "/(main)/map",
            params: { room: action.target_id || "", t: Date.now().toString() },
          });
          break;
        case "OPEN_SCHEDULE":
          router.push("/(main)/schedule");
          break;
        case "OPEN_GRADES":
        case "OPEN_TUITION":
          router.push("/(main)/grades");
          break;
        case "OPEN_SOS":
          router.push("/(main)/sos");
          break;
        case "OPEN_FEEDBACK":
          router.push("/(main)/feedback");
          break;
        case "OPEN_PROFILE":
          router.push("/(main)/profile");
          break;
        case "OPEN_SETTINGS":
          router.push("/(main)/profile/settings");
          break;
        case "OPEN_CHANGE_PASSWORD":
          router.push("/(main)/profile/change_password");
          break;
        case "OPEN_NEWS":
          router.push("/(main)/home/all_articles");
          break;
        case "CONTACT_SUPPORT":
          Linking.openURL(`tel:${action.target_id || "0329106783"}`).catch(() => {});
          break;
      }
    },
    [router]
  );

  const handleOpenArticle = useCallback(
    (article: ChatArticleCard) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const finalImgUrl = article.imageUrl ? getNewsImageUrl(article.imageUrl, 0) : "";
      router.push({
        pathname: "/(main)/home/home_detail",
        params: {
          id: String(article.id || ""),
          title: article.title,
          summary: article.summary || "",
          content: article.content || article.summary || "",
          date: article.date || "",
          sender: article.sender || "Trường Đại học Tây Nguyên",
          author: article.author || article.sender || "Trường Đại học Tây Nguyên",
          category: article.category || (article.type === "news" ? "Tin hoạt động" : "Thông báo sinh viên"),
          source: article.sourceName || "Website TTN.edu.vn",
          badge: article.badge || (article.type === "news" ? "Tin hoạt động" : "Thông báo SV"),
          link: article.link || "",
          type: article.type || "news",
          imageUrl: finalImgUrl,
          isFallback: "false",
          returnTo: "/(main)/chat",
          attachments:
            article.attachments && article.attachments.length > 0
              ? JSON.stringify(article.attachments)
              : "",
        },
      });
    },
    [router]
  );

  const handleSendMessage = useCallback(
    async (textToSend?: string) => {
      const text = (textToSend || inputMessage).trim();
      if (!text || loading) return;

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: text,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInputMessage("");
      setLoading(true);

      const history = messages.slice(-4).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      try {
        const response = await apiAskChatbot(text, history, studentContext);

        const botMsg: ChatMessage = {
          id: `bot-${Date.now()}`,
          role: "assistant",
          content: response.reply,
          intent: response.intent,
          article: response.article,
          action: response.action,
          suggested_questions: response.suggested_questions,
          engine: response.engine,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };

        setMessages((prev) => [...prev, botMsg]);
      } catch {
        const errorMsg: ChatMessage = {
          id: `bot-err-${Date.now()}`,
          role: "assistant",
          content: "Xin lỗi, đã xảy ra lỗi khi xử lý yêu cầu. Vui lòng thử lại sau.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setLoading(false);
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 150);
      }
    },
    [inputMessage, loading, messages, studentContext]
  );

  const handleResetChat = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setMessages([]);
  }, []);

  const hasMessages = messages.length > 0;

  return (
    <View style={[styles.screenContainer, { backgroundColor: colors.background }]}>
      {/* 2 quả cầu sáng phản chiếu nền kính mờ (Ambient Frosted Mesh Glow) */}
      <View
        style={[
          styles.ambientGlowTop,
          {
            backgroundColor: isDark ? "rgba(59, 130, 246, 0.16)" : "rgba(37, 99, 235, 0.08)",
          },
        ]}
      />
      <View
        style={[
          styles.ambientGlowBottom,
          {
            backgroundColor: isDark ? "rgba(139, 92, 246, 0.14)" : "rgba(99, 102, 241, 0.07)",
          },
        ]}
      />

      <NavHeader
        title="TTN Smart Bot"
        subtitle="Trực tuyến • Trợ lý AI"
        avatar={<ChatBotAvatar size={36} showOnlineDot={true} />}
        showBack={true}
        onBack={() => router.back()}
        rightElement={
          <TouchableOpacity
            onPress={handleResetChat}
            style={[
              styles.resetHeaderBtn,
              {
                backgroundColor: "rgba(255, 255, 255, 0.18)",
                borderColor: "rgba(255, 255, 255, 0.28)",
              },
            ]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Làm mới cuộc trò chuyện"
          >
            <Feather name="rotate-ccw" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <Animated.View style={{ flex: 1, paddingBottom: keyboardOffset }}>
        {hasMessages ? (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ChatMessageItem
                message={item}
                onExecuteAction={handleExecuteAction}
                onOpenArticle={handleOpenArticle}
                onSelectPrompt={handleSendMessage}
              />
            )}
            contentContainerStyle={styles.chatListContent}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            ListFooterComponent={
              loading ? (
                <View style={styles.thinkingRow}>
                  <ChatBotAvatar size={34} />
                  <GlassView
                    style={[
                      styles.thinkingBubble,
                      {
                        backgroundColor: isDark ? "rgba(30, 41, 59, 0.78)" : "rgba(255, 255, 255, 0.88)",
                        borderColor: isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.95)",
                      },
                    ]}
                    borderRadius={20}
                    borderWidth={1.2}
                  >
                    <ChatTypingDots color={colors.primary} />
                    <Text style={[styles.thinkingText, { color: colors.textSecondary }]}>
                      Đang suy nghĩ...
                    </Text>
                  </GlassView>
                </View>
              ) : null
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScrollBeginDrag={Keyboard.dismiss}
          />
        ) : (
          <FlatList
            data={[1]}
            keyExtractor={() => "welcome"}
            renderItem={() => <ChatWelcomeView onSelectPrompt={handleSendMessage} />}
            contentContainerStyle={styles.welcomeScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScrollBeginDrag={Keyboard.dismiss}
          />
        )}

        {hasMessages && suggestions.length > 0 && (
          <View style={styles.suggestionRow}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={suggestions}
              keyExtractor={(s) => s.id}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    handleSendMessage(item.text);
                  }}
                  style={[
                    styles.suggestionChip,
                    {
                      backgroundColor: "transparent",
                      borderColor: isDark ? "rgba(96, 165, 250, 0.35)" : "rgba(37, 99, 235, 0.28)",
                    },
                  ]}
                  activeOpacity={0.72}
                  accessibilityRole="button"
                  accessibilityLabel={item.text}
                >
                  <Feather
                    name={(item.icon as keyof typeof Feather.glyphMap) || "help-circle"}
                    size={13}
                    color={isDark ? "#93C5FD" : "#2563EB"}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.suggestionText, { color: isDark ? "#DBEAFE" : "#1D4ED8" }]}>{item.text}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        <ChatInputBar
          value={inputMessage}
          onChangeText={setInputMessage}
          onSend={() => handleSendMessage()}
          disabled={loading}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
        />
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  ambientGlowTop: {
    position: "absolute",
    top: 30,
    right: -40,
    width: 250,
    height: 250,
    borderRadius: 125,
    pointerEvents: "none",
  },
  ambientGlowBottom: {
    position: "absolute",
    bottom: 80,
    left: -60,
    width: 280,
    height: 280,
    borderRadius: 140,
    pointerEvents: "none",
  },
  resetHeaderBtn: {
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  chatListContent: {
    padding: 16,
    paddingBottom: 20,
    gap: 12,
  },
  welcomeScrollContent: {
    paddingBottom: 40,
  },
  thinkingRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 6,
  },
  thinkingBubble: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderBottomLeftRadius: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  thinkingText: {
    fontSize: 12.5,
    fontWeight: "600",
    fontStyle: "italic",
  },
  suggestionRow: {
    paddingVertical: 8,
  },
  suggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8.5,
    borderRadius: GlassTokens.radii.pill,
    borderWidth: 1.2,
    elevation: 0,
  },
  suggestionText: {
    fontSize: 12,
    fontWeight: "600",
  },
});

